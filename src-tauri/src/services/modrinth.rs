//! Modrinth v2: GET plus der lesende `POST version_files/update`, feste Origins, begrenzte Antworten.
use super::{
    content::fs_safety::safe_path,
    limits::{API_JSON_LIMIT, FILE_LIMIT, PAGE_SIZE, QUERY_MAX},
    providers::SearchQuery,
    transport::{base_client_builder, read_capped, Digests, DOWNLOAD_TOO_BIG},
};
use crate::{
    coded,
    error::{AppError, AppResult},
    models::{Instance, ModKind, ModSource},
};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use std::{
    collections::{BTreeMap, HashMap, HashSet, VecDeque},
    time::Duration,
};

const API: &str = "https://api.modrinth.com/v2";
const MAX_IDENTIFIER_LEN: usize = 128;
const MAX_SEARCH_OFFSET: u32 = 100_000;
/// Projekte je Sammelabfrage der Inhaltsliste.
pub(crate) const MAX_PROJECT_IDS: usize = 500;
/// So viele IDs nimmt `GET versions` je Aufruf.
const VERSION_IDS_PER_CALL: usize = 100;
/// Mods einer Instanz, die ein Abhängigkeitsabgleich noch berücksichtigt.
const MAX_INSTALLED_MODS: usize = 1000;
/// Anfragen, die ein Abhängigkeitsabgleich an Modrinth stellen darf.
const MAX_API_CALLS: u32 = 192;
/// Neue Projekte (ohne die schon vorhandenen), die eine Installation hinzufügen darf.
const MAX_NEW_PROJECTS: usize = 64;
/// Wartende Versionen im Abhängigkeitsabgleich über die schon vorhandenen Mods hinaus.
const MAX_QUEUE_SLACK: usize = 128;
/// Wie oft ein exakt festgelegter Stand den Abhängigkeitsgraphen neu aufbauen darf.
const MAX_REBUILDS: u32 = 16;
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchResponse {
    pub hits: Vec<Hit>,
    pub total_hits: u64,
    pub offset: u32,
    pub limit: u32,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Hit {
    pub project_id: String,
    pub slug: String,
    pub title: String,
    pub description: String,
    pub icon_url: Option<String>,
    pub project_type: String,
    pub downloads: u64,
    pub author: String,
    #[serde(default)]
    pub categories: Vec<String>,
}
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Project {
    pub id: String,
    pub slug: String,
    pub title: String,
    pub description: String,
    pub body: String,
    pub icon_url: Option<String>,
    pub project_type: String,
    pub client_side: String,
    pub server_side: String,
    /// Projektseite bei Anbietern ohne eigene Installation (Technic, CurseForge); Modrinth sendet sie nicht.
    #[serde(default)]
    pub web_url: Option<String>,
    #[serde(default)]
    pub downloads: u64,
    #[serde(default)]
    pub categories: Vec<String>,
    /// Bilder der Projektseite; nur Modrinth liefert sie.
    #[serde(default)]
    pub gallery: Vec<GalleryImage>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GalleryImage {
    pub url: String,
    /// Das Bild in voller Größe; `url` ist bei Modrinth nur eine verkleinerte Fassung.
    #[serde(default)]
    pub raw_url: Option<String>,
    #[serde(default)]
    pub featured: bool,
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Version {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub version_number: String,
    pub game_versions: Vec<String>,
    pub loaders: Vec<String>,
    /// release, beta oder alpha; fehlt es, gilt die Version als Release.
    #[serde(default = "default_release")]
    pub version_type: String,
    /// ISO-8601 (UTC, gleiches Format bei Modrinth), daher als Text vergleichbar.
    #[serde(default)]
    pub date_published: String,
    /// Änderungsprotokoll (Markdown); Anbieter ohne Protokoll lassen es leer.
    #[serde(default)]
    pub changelog: Option<String>,
    pub files: Vec<File>,
    pub dependencies: Vec<Dependency>,
}
fn default_release() -> String {
    "release".into()
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct File {
    pub hashes: BTreeMap<String, String>,
    pub url: String,
    pub filename: String,
    pub primary: bool,
    pub size: u64,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Dependency {
    pub version_id: Option<String>,
    pub project_id: Option<String>,
    pub file_name: Option<String>,
    pub dependency_type: String,
}

pub fn client() -> AppResult<reqwest::Client> {
    Ok(base_client_builder().timeout(Duration::from_secs(120)).build()?)
}
/// Client für große Dateien (Modpack-Zips, Mod-JARs): kein Gesamt-Timeout, nur Verbindungsaufbau und Stillstand
/// (60 s ohne ein einziges Byte). Ein 500-MB-Pack auf langsamer Leitung darf Minuten brauchen, ein hängender Server nicht.
pub fn download_client() -> AppResult<reqwest::Client> {
    Ok(base_client_builder().read_timeout(Duration::from_secs(60)).build()?)
}
pub fn identifier(s: &str) -> AppResult<()> {
    if s.is_empty()
        || s.len() > MAX_IDENTIFIER_LEN
        || !s
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_' || b == b'.')
        || s == "."
        || s == ".."
    {
        return Err(AppError::invalid(coded!("errors.modrinth.invalidIdentifier")));
    }
    Ok(())
}
pub async fn bytes(request: reqwest::RequestBuilder, limit: u64) -> AppResult<Vec<u8>> {
    let mut response = request.send().await?.error_for_status()?;
    if !response.status().is_success() {
        return Err(AppError::invalid(coded!("errors.modrinth.redirectRejected")));
    }
    read_capped(&mut response, limit, DOWNLOAD_TOO_BIG).await
}
async fn api<T: DeserializeOwned>(
    client: &reqwest::Client,
    path: &str,
    query: &[(String, String)],
) -> AppResult<T> {
    Ok(serde_json::from_slice(&bytes(client.get(api_url(path, query)?), API_JSON_LIMIT).await?)?)
}

fn api_url(path: impl std::fmt::Display, query: &[(String, String)]) -> AppResult<reqwest::Url> {
    let mut url = parse_url(&format!("{API}/{path}"))?;
    url.query_pairs_mut().extend_pairs(query);
    Ok(url)
}
/// Quilt lädt auch Fabric-Mods: Katalog und Versionen fragen dann beide Loader an (ODER).
fn loaders_to_query(loader: &str) -> Vec<&str> {
    if loader == "quilt" { vec!["quilt", "fabric"] } else { vec![loader] }
}

/// Die Filter der Suche als Modrinth-Facetten: zwischen den Gruppen UND, innerhalb einer ODER.
fn search_facets(request: &SearchQuery) -> Vec<Vec<String>> {
    let mut facets = vec![vec![format!("project_type:{}", request.project_type.name())]];
    if let Some(mc) = &request.mc {
        facets.push(vec![format!("versions:{mc}")]);
    }
    if let Some(loader) = &request.loader {
        facets.push(loaders_to_query(loader).iter().map(|l| format!("categories:{l}")).collect());
    }
    if let Some(category) = &request.category {
        facets.push(vec![format!("categories:{category}")]);
    }
    facets
}

pub async fn search(client: &reqwest::Client, request: &SearchQuery) -> AppResult<SearchResponse> {
    request.ensure_within(QUERY_MAX, MAX_SEARCH_OFFSET)?;
    let facets = search_facets(request);
    api(
        client,
        "search",
        &[
            ("query".into(), request.query.clone()),
            ("facets".into(), serde_json::to_string(&facets)?),
            ("index".into(), request.sort().name().into()),
            ("offset".into(), request.offset.to_string()),
            ("limit".into(), PAGE_SIZE.to_string()),
        ],
    )
    .await
}
/// Mehrere Projekte in einem Aufruf (Icons und Namen für die Inhaltsliste einer Instanz).
pub async fn projects(client: &reqwest::Client, ids: &[String]) -> AppResult<Vec<Project>> {
    if ids.len() > MAX_PROJECT_IDS {
        return Err(AppError::invalid(coded!("errors.modrinth.tooManyProjects")));
    }
    ids.iter().try_for_each(|id| identifier(id))?;
    if ids.is_empty() {
        return Ok(Vec::new());
    }
    api(client, "projects", &[("ids".into(), serde_json::to_string(ids)?)]).await
}
pub async fn project(client: &reqwest::Client, id: &str) -> AppResult<Project> {
    identifier(id)?;
    api(client, &format!("project/{id}"), &[]).await
}
pub async fn version(client: &reqwest::Client, id: &str) -> AppResult<Version> {
    identifier(id)?;
    let v: Version = api(client, &format!("version/{id}"), &[]).await?;
    if v.id != id {
        return Err(AppError::invalid(coded!("errors.modrinth.versionIdMismatch")));
    }
    Ok(v)
}
/// Änderungsprotokoll einer Version (Markdown); `None`, wenn die Autoren keins geschrieben haben.
pub async fn changelog(client: &reqwest::Client, id: &str) -> AppResult<Option<String>> {
    #[derive(Deserialize)]
    struct Notes {
        #[serde(default)]
        changelog: Option<String>,
    }
    identifier(id)?;
    let notes: Notes = api(client, &format!("version/{id}"), &[]).await?;
    Ok(notes.changelog.filter(|text| !text.trim().is_empty()))
}
pub async fn versions(
    client: &reqwest::Client,
    id: &str,
    mc: Option<&str>,
    loader: Option<&str>,
) -> AppResult<Vec<Version>> {
    api(client, &format!("project/{id}/version"), &version_query(id, mc, loader)?).await
}
/// Wie [`versions`], aber nur Versionen mit dem Status `listed`: Entwürfe, Archiviertes und nicht Gelistetes fehlen.
pub async fn listed_versions(
    client: &reqwest::Client,
    id: &str,
    mc: &str,
    loader: &str,
) -> AppResult<Vec<Version>> {
    let query = version_query(id, Some(mc), Some(loader))?;
    let url = api_url(format_args!("project/{id}/version"), &query)?;
    parse_listed_versions(&bytes(client.get(url), API_JSON_LIMIT).await?)
}
fn version_query(id: &str, mc: Option<&str>, loader: Option<&str>) -> AppResult<Vec<(String, String)>> {
    identifier(id)?;
    let mut q = Vec::new();
    if let Some(mc) = mc {
        identifier(mc)?;
        q.push(("game_versions".into(), serde_json::to_string(&[mc])?));
    }
    if let Some(loader) = loader {
        identifier(loader)?;
        q.push(("loaders".into(), serde_json::to_string(&loaders_to_query(loader))?));
    }
    Ok(q)
}
/// Eine Version samt dem Status, den `Version` selbst nicht trägt; ohne Angabe gilt sie als nicht gelistet.
#[derive(Deserialize)]
struct StatusVersion {
    #[serde(flatten)]
    version: Version,
    #[serde(default)]
    status: String,
}
pub fn parse_listed_versions(body: &[u8]) -> AppResult<Vec<Version>> {
    let all: Vec<StatusVersion> = serde_json::from_slice(body)?;
    Ok(all.into_iter().filter(|v| v.status == "listed").map(|v| v.version).collect())
}
/// Mehrere Versionen in einem Aufruf je 100 IDs; jede angefragte muss genau so zurückkommen.
pub async fn versions_by_ids(client: &reqwest::Client, ids: &[String]) -> AppResult<Vec<Version>> {
    let mut out = Vec::new();
    for chunk in ids.chunks(VERSION_IDS_PER_CALL) {
        chunk.iter().try_for_each(|id| identifier(id))?;
        let got: Vec<Version> = api(client, "versions", &[("ids".into(), serde_json::to_string(chunk)?)]).await?;
        if got.len() != chunk.len() || !got.iter().all(|v| chunk.contains(&v.id)) {
            return Err(AppError::invalid(coded!("errors.modrinth.versionsMismatch")));
        }
        out.extend(got);
    }
    Ok(out)
}
/// Neueste Release-Version je SHA-1 für Loader und MC-Version; Schlüssel ist der gesendete Hash.
pub async fn latest_by_hash(
    client: &reqwest::Client,
    hashes: &[String],
    loaders: &[&str],
    mc: &str,
) -> AppResult<HashMap<String, Version>> {
    identifier(mc)?;
    if hashes.is_empty() {
        return Ok(HashMap::new());
    }
    let url = parse_url(&format!("{API}/version_files/update"))?;
    let body = serde_json::json!({
        "hashes": hashes, "algorithm": "sha1", "loaders": loaders, "game_versions": [mc],
        // Nur stabile Versionen anbieten; Betas bleiben eine bewusste Wahl über „Andere Version“.
        "version_types": ["release"]
    });
    Ok(serde_json::from_slice(&bytes(client.post(url).json(&body), API_JSON_LIMIT).await?)?)
}
/// Version je SHA-1 (`POST version_files`); nur Antworten, deren Dateien den Hash wirklich tragen.
pub async fn versions_by_hash(
    client: &reqwest::Client,
    hashes: &[String],
) -> AppResult<HashMap<String, Version>> {
    versions_by_algorithm(client, hashes, "sha1").await
}
/// Wie [`versions_by_hash`] mit SHA-512; Schlüssel ist der kleingeschriebene Hash.
pub async fn versions_by_sha512(
    client: &reqwest::Client,
    hashes: &[String],
) -> AppResult<HashMap<String, Version>> {
    versions_by_algorithm(client, hashes, "sha512").await
}
async fn versions_by_algorithm(
    client: &reqwest::Client,
    hashes: &[String],
    algorithm: &str,
) -> AppResult<HashMap<String, Version>> {
    if hashes.is_empty() {
        return Ok(HashMap::new());
    }
    let url = parse_url(&format!("{API}/version_files"))?;
    let body = serde_json::json!({ "hashes": hashes, "algorithm": algorithm });
    let found: HashMap<String, Version> =
        serde_json::from_slice(&bytes(client.post(url).json(&body), API_JSON_LIMIT).await?)?;
    Ok(carrying_their_hash(found, algorithm))
}
/// Behält nur Antworten mit gültigen IDs, von denen eine Datei den angefragten Hash trägt.
fn carrying_their_hash(found: HashMap<String, Version>, algorithm: &str) -> HashMap<String, Version> {
    found
        .into_iter()
        .filter(|(hash, v)| {
            identifier(&v.project_id).is_ok()
                && identifier(&v.id).is_ok()
                && v.files.iter().any(|f| f.hashes.get(algorithm).is_some_and(|h| h.eq_ignore_ascii_case(hash)))
        })
        .map(|(hash, v)| (hash.to_ascii_lowercase(), v))
        .collect()
}
fn parse_url(s: &str) -> AppResult<reqwest::Url> {
    reqwest::Url::parse(s)
        .map_err(|e| AppError::invalid(coded!("errors.modrinth.invalidUrl").with_details(e.to_string())))
}
pub fn download_url(s: &str) -> AppResult<reqwest::Url> {
    let url = parse_url(s)?;
    if url.scheme() != "https"
        || url.host_str() != Some("cdn.modrinth.com")
        || url.port_or_known_default() != Some(443)
        || !url.username().is_empty()
        || url.password().is_some()
        || url.fragment().is_some()
    {
        return Err(AppError::invalid(coded!("errors.modrinth.downloadOriginNotAllowed")));
    }
    Ok(url)
}
/// Modrinth nennt für jede Datei SHA-1 und SHA-512; beide müssen angegeben sein und stimmen.
pub fn verify(data: &[u8], size: u64, hashes: &BTreeMap<String, String>) -> AppResult<()> {
    if data.len() as u64 != size {
        return Err(AppError::invalid(coded!("errors.modrinth.fileSizeMismatch")));
    }
    let digests = Digests::of(data);
    for key in ["sha1", "sha512"] {
        let hash = hashes
            .get(key)
            .ok_or_else(|| AppError::invalid(coded!("errors.modrinth.hashMissing", algorithm = key)))?;
        digests.check_one(key, hash)?;
    }
    Ok(())
}
pub async fn download(client: &reqwest::Client, file: &File) -> AppResult<Vec<u8>> {
    if file.size > FILE_LIMIT {
        return Err(AppError::invalid(coded!("errors.modrinth.fileTooLarge")));
    }
    let data = bytes(client.get(download_url(&file.url)?), file.size).await?;
    verify(&data, file.size, &file.hashes)?;
    Ok(data)
}
/// Die als primär markierte Datei mit der Endung `extension`, sonst die einzige; ein bloßer Dateiname.
pub fn primary(version: &Version, extension: &str) -> AppResult<File> {
    let files: Vec<&File> = version.files.iter().filter(|f| f.filename.ends_with(extension)).collect();
    let only = || match files.as_slice() {
        [only] => Some(*only),
        _ => None,
    };
    let selected = files
        .iter()
        .find(|f| f.primary)
        .copied()
        .or_else(only)
        .ok_or_else(|| AppError::invalid(coded!("errors.modrinth.noPrimaryFile")))?;
    safe_path(&selected.filename)?;
    if selected.filename.contains('/') {
        return Err(AppError::invalid(coded!("errors.modrinth.fileNameHasDirectory")));
    }
    Ok(selected.clone())
}
pub fn compatible(v: &Version, instance: &Instance) -> AppResult<()> {
    if !v.game_versions.contains(&instance.minecraft_version) || !instance.loader.runs(&v.loaders) {
        return Err(AppError::invalid(coded!("errors.modrinth.incompatibleModVersion", version = v.id)));
    }
    Ok(())
}
/// Nimmt `v` in `selected` auf, sofern das Projekt dort noch fehlt; `true`, wenn es neu hinzukam. Eine andere
/// Version desselben Projekts ist ein Fehler.
pub fn insert_if_consistent(selected: &mut HashMap<String, Version>, v: Version) -> AppResult<bool> {
    if let Some(old) = selected.get(&v.project_id) {
        if old.id != v.id {
            return Err(AppError::invalid(coded!("errors.modrinth.conflictingVersions", project = v.project_id)));
        }
        return Ok(false);
    }
    selected.insert(v.project_id.clone(), v);
    Ok(true)
}

/// Erklärt eine der gewählten Versionen eine andere der gewählten für unverträglich?
pub fn has_incompatibility(selected: &HashMap<String, Version>) -> bool {
    selected.values().flat_map(|v| &v.dependencies).filter(|d| d.dependency_type == "incompatible").any(|d| {
        selected.values().any(|other| {
            d.version_id.as_ref().map_or_else(|| d.project_id.as_ref() == Some(&other.project_id), |id| id == &other.id)
        })
    })
}

/// Löst die Pflicht-Abhängigkeiten der Version `root` gegen die aktiven Modrinth-Mods der Instanz auf und liefert
/// alle beteiligten Versionen nach Projekt sortiert.
pub async fn resolve(client: &reqwest::Client, root: &str, instance: &Instance) -> AppResult<Vec<Version>> {
    let root = version(client, root).await?;
    let installed = installed_versions(client, instance).await?;
    let mut resolver = Resolver::new(client, instance, root, installed)?;
    resolver.run().await?;
    resolver.finish()
}

/// Versionen der aktiven Modrinth-Mods der Instanz, eine Sammelabfrage je 100.
async fn installed_versions(client: &reqwest::Client, instance: &Instance) -> AppResult<Vec<Version>> {
    let mut ids: Vec<String> = instance
        .mods
        .iter()
        .filter(|m| m.enabled && m.kind == ModKind::Mod)
        .filter_map(|m| match &m.source {
            ModSource::Modrinth { version_id, .. } => Some(version_id.clone()),
            _ => None,
        })
        .collect();
    ids.sort();
    ids.dedup();
    if ids.len() > MAX_INSTALLED_MODS {
        return Err(AppError::invalid(coded!("errors.modrinth.tooManyInstalledMods")));
    }
    versions_by_ids(client, &ids).await
}

/// Zählt die Anfragen eines Abhängigkeitsabgleichs und die Neuaufbauten des Graphen gegen ihre Grenzen.
struct ResolveBudget {
    calls: u32,
    rebuilds: u32,
}

impl ResolveBudget {
    /// Die Wurzelversion ist schon geladen; die Sammelabfragen der installierten Versionen zählen nicht.
    fn new() -> Self {
        Self { calls: 1, rebuilds: 0 }
    }

    /// Zählt eine Anfrage, deren Grenze erst die nächste Prüfung zieht.
    fn count_call(&mut self) {
        self.calls += 1;
    }

    fn spend_call(&mut self) -> AppResult<()> {
        self.count_call();
        self.check_calls()
    }

    fn check_calls(&self) -> AppResult<()> {
        if self.calls > MAX_API_CALLS {
            return Err(limit_reached());
        }
        Ok(())
    }

    /// Noch Platz für weitere Abhängigkeiten: `queued` wartende Versionen bei `installed` vorhandenen Projekten.
    fn check_queue(&self, queued: usize, installed: usize) -> AppResult<()> {
        self.check_calls()?;
        if queued > MAX_QUEUE_SLACK + installed {
            return Err(limit_reached());
        }
        Ok(())
    }

    fn check_added_projects(&self, added: usize) -> AppResult<()> {
        if added > MAX_NEW_PROJECTS {
            return Err(limit_reached());
        }
        Ok(())
    }

    fn spend_rebuild(&mut self) -> AppResult<()> {
        self.rebuilds += 1;
        if self.rebuilds > MAX_REBUILDS {
            return Err(AppError::invalid(coded!("errors.modrinth.rebuildLimitReached")));
        }
        Ok(())
    }
}

fn limit_reached() -> AppError {
    AppError::invalid(coded!("errors.modrinth.dependencyLimitReached"))
}

/// Zustand des Abhängigkeitsgraphen: exakt festgelegte und vorläufig gewählte Versionen, dazu die Versionen und
/// Projekte, die noch zu besuchen sind.
#[derive(Default)]
struct Graph {
    pinned: HashMap<String, Version>,
    selected: HashMap<String, Version>,
    queue: VecDeque<Version>,
    deferred: VecDeque<String>,
}

impl Graph {
    /// Exakte Vorgaben schlagen vorläufig gewählte neueste Versionen; dann wird neu aufgebaut, damit deren
    /// Nachfahren verschwinden. `true`, wenn neu aufgebaut wird.
    /// ponytail: festgelegte Stände bleiben, kein SAT/Backtracking; widersprüchliche exakte Vorgaben scheitern.
    fn pin_and_rebuild(&mut self, child: &Version) -> AppResult<bool> {
        insert_if_consistent(&mut self.pinned, child.clone())?;
        let superseded = self.selected.get(&child.project_id).is_some_and(|v| v.id != child.id);
        if !superseded {
            return Ok(false);
        }
        self.selected.clear();
        self.deferred.clear();
        self.queue.clear();
        let mut roots: Vec<_> = self.pinned.values().cloned().collect();
        roots.sort_by(|a, b| a.project_id.cmp(&b.project_id));
        self.queue.extend(roots);
        Ok(true)
    }

    /// Festgelegte oder gewählte Version des Projekts `project_id`.
    fn chosen_of_project(&self, project_id: &str) -> Option<&Version> {
        self.pinned.get(project_id).or_else(|| self.selected.get(project_id))
    }

    /// Festgelegte oder gewählte Version mit der Versions-ID `version_id`.
    fn chosen_version(&self, version_id: &str) -> Option<&Version> {
        self.pinned.values().chain(self.selected.values()).find(|v| v.id == version_id)
    }
}

/// Breitensuche über die Pflicht-Abhängigkeiten innerhalb der Grenzen von [`ResolveBudget`].
struct Resolver<'a> {
    client: &'a reqwest::Client,
    instance: &'a Instance,
    /// Schon installierte Projekte kamen mit der Instanz (oft aus einem Pack) und legen den Graphen nur fest. Die
    /// Client- und Verträglichkeitsprüfungen gelten dem, was dieser Vorgang hinzufügt, die Wurzel eingeschlossen.
    installed: HashSet<String>,
    graph: Graph,
    budget: ResolveBudget,
}

impl<'a> Resolver<'a> {
    fn new(client: &'a reqwest::Client, instance: &'a Instance, root: Version, installed: Vec<Version>) -> AppResult<Self> {
        let installed_projects = installed.iter().map(|v| v.project_id.clone()).filter(|p| p != &root.project_id).collect();
        let mut graph = Graph { queue: VecDeque::from([root]), ..Graph::default() };
        graph.queue.extend(installed);
        for v in &graph.queue {
            insert_if_consistent(&mut graph.pinned, v.clone())?;
        }
        Ok(Self { client, instance, installed: installed_projects, graph, budget: ResolveBudget::new() })
    }

    async fn run(&mut self) -> AppResult<()> {
        while let Some(v) = self.next_version().await? {
            self.visit(v).await?;
        }
        Ok(())
    }

    /// Nächste Version aus der Warteschlange; ist sie leer, die passende eines zurückgestellten Projekts.
    async fn next_version(&mut self) -> AppResult<Option<Version>> {
        if let Some(v) = self.graph.queue.pop_front() {
            return Ok(Some(v));
        }
        while let Some(project_id) = self.graph.deferred.pop_front() {
            if !self.graph.selected.contains_key(&project_id) {
                self.budget.spend_call()?;
                return self.runnable_version_of(&project_id).await.map(Some);
            }
        }
        Ok(None)
    }

    /// Neueste Version des Projekts, die die Instanz starten kann. Ohne Loader-Filter angefragt: Quilt nimmt Quilt-
    /// und Fabric-Versionen.
    async fn runnable_version_of(&self, project_id: &str) -> AppResult<Version> {
        versions(self.client, project_id, Some(&self.instance.minecraft_version), None)
            .await?
            .into_iter()
            .find(|v| self.instance.loader.runs(&v.loaders))
            .ok_or_else(|| AppError::invalid(coded!("errors.modrinth.noCompatibleDependency")))
    }

    async fn visit(&mut self, v: Version) -> AppResult<()> {
        let added = !self.installed.contains(&v.project_id);
        if added {
            compatible(&v, self.instance)?;
        }
        if !insert_if_consistent(&mut self.graph.selected, v.clone())? {
            return Ok(());
        }
        if added {
            self.check_added_project(&v).await?;
        }
        self.enqueue_dependencies(&v).await
    }

    /// Ein hinzukommendes Projekt passt noch ins Budget neuer Projekte und ist eine Client-Mod.
    async fn check_added_project(&mut self, v: &Version) -> AppResult<()> {
        self.budget.spend_call()?;
        self.budget.check_added_projects(self.graph.selected.keys().filter(|p| !self.installed.contains(*p)).count())?;
        let p = project(self.client, &v.project_id).await?;
        if p.id != v.project_id || p.project_type != "mod" || p.client_side == "unsupported" {
            return Err(AppError::invalid(coded!("errors.modrinth.notClientMod")));
        }
        Ok(())
    }

    async fn enqueue_dependencies(&mut self, v: &Version) -> AppResult<()> {
        for d in v.dependencies.iter().filter(|d| d.dependency_type == "required") {
            self.budget.check_queue(self.graph.queue.len(), self.installed.len())?;
            let Some(child) = self.next_child(d).await? else { continue };
            if d.project_id.as_ref().is_some_and(|p| p != &child.project_id) {
                return Err(AppError::invalid(coded!("errors.modrinth.dependencyProjectMismatch")));
            }
            if d.version_id.is_some() && self.graph.pin_and_rebuild(&child)? {
                return self.budget.spend_rebuild();
            }
            self.graph.queue.push_back(child);
        }
        Ok(())
    }

    /// Version, die `d` verlangt: die exakt genannte oder die schon gewählte des Projekts. `None`, wenn das Projekt
    /// zurückgestellt wird, bis die Warteschlange leer ist.
    async fn next_child(&mut self, d: &Dependency) -> AppResult<Option<Version>> {
        if let Some(version_id) = &d.version_id {
            if let Some(same) = self.graph.chosen_version(version_id) {
                return Ok(Some(same.clone()));
            }
            self.budget.count_call();
            return version(self.client, version_id).await.map(Some);
        }
        let Some(project_id) = &d.project_id else {
            return Err(AppError::invalid(coded!("errors.modrinth.fileDependencyUnsupported")));
        };
        if let Some(existing) = self.graph.chosen_of_project(project_id) {
            return Ok(Some(existing.clone()));
        }
        self.graph.deferred.push_back(project_id.clone());
        Ok(None)
    }

    fn finish(self) -> AppResult<Vec<Version>> {
        if has_incompatibility(&self.graph.selected) {
            return Err(AppError::invalid(coded!("errors.modrinth.incompatibleDependencies")));
        }
        let mut result: Vec<_> = self.graph.selected.into_values().collect();
        result.sort_by(|a, b| a.project_id.cmp(&b.project_id));
        Ok(result)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn version_urls_keep_the_fixed_api_and_quilt_fallback_query() {
        let query = version_query("fabric-api", Some("1.21.1"), Some("quilt")).unwrap();

        let url = api_url("project/fabric-api/version", &query).unwrap();

        assert_eq!(url.origin().ascii_serialization(), "https://api.modrinth.com");
        assert_eq!(url.path(), "/v2/project/fabric-api/version");
        assert_eq!(
            url.query_pairs().map(|(key, value)| (key.into_owned(), value.into_owned())).collect::<Vec<_>>(),
            query
        );
        assert_eq!(query[1].1, r#"["quilt","fabric"]"#);
    }

    fn v(id: &str) -> Version {
        Version {
            id: id.into(),
            project_id: "project".into(),
            name: "test".into(),
            version_number: "1".into(),
            game_versions: vec!["1.21.1".into()],
            loaders: vec!["fabric".into()],
            version_type: default_release(),
            date_published: String::new(),
            changelog: None,
            files: vec![],
            dependencies: vec![],
        }
    }
    #[test]
    fn search_facets_combine_type_version_loader_and_category() {
        use super::super::providers::ProjectType;
        let mut search = SearchQuery::of("sodium", ProjectType::Mod);
        assert_eq!(search_facets(&search), vec![vec!["project_type:mod"]]);
        search.mc = Some("1.21.1".into());
        search.loader = Some("quilt".into());
        search.category = Some("optimization".into());
        assert_eq!(
            search_facets(&search),
            vec![
                vec!["project_type:mod"],
                vec!["versions:1.21.1"],
                vec!["categories:quilt", "categories:fabric"],
                vec!["categories:optimization"],
            ]
        );
    }
    #[test]
    fn project_and_version_keep_gallery_and_changelog_when_present() {
        let project: Project = serde_json::from_value(serde_json::json!({
            "id": "p", "slug": "p", "title": "P", "description": "", "body": "", "icon_url": null,
            "project_type": "modpack", "client_side": "optional", "server_side": "optional",
            "downloads": 12, "categories": ["adventure"],
            "gallery": [
                { "url": "https://cdn.modrinth.com/a_350.webp", "raw_url": "https://cdn.modrinth.com/a.png", "featured": true, "title": "A", "description": null },
                { "url": "https://cdn.modrinth.com/b.png" }
            ]
        }))
        .unwrap();
        assert_eq!((project.downloads, project.gallery.len(), project.gallery[0].featured), (12, 2, true));
        assert_eq!(project.gallery[0].raw_url.as_deref(), Some("https://cdn.modrinth.com/a.png"));
        assert!(project.gallery[1].raw_url.is_none());
        let bare: Project = serde_json::from_value(serde_json::json!({
            "id": "p", "slug": "p", "title": "P", "description": "", "body": "", "icon_url": null,
            "project_type": "mod", "client_side": "required", "server_side": "optional"
        }))
        .unwrap();
        assert!(bare.gallery.is_empty() && bare.categories.is_empty());
        let version: Version = serde_json::from_value(serde_json::json!({
            "id": "v", "project_id": "p", "name": "N", "version_number": "1", "game_versions": [], "loaders": [],
            "files": [], "dependencies": [], "changelog": "- fixed", "date_published": "2026-01-02T03:04:05Z"
        }))
        .unwrap();
        assert_eq!(version.changelog.as_deref(), Some("- fixed"));
    }
    #[test]
    fn dependency_dedup_cycle_and_conflict() {
        let mut selected = HashMap::new();
        assert!(insert_if_consistent(&mut selected, v("v1")).unwrap());
        assert!(!insert_if_consistent(&mut selected, v("v1")).unwrap());
        assert!(insert_if_consistent(&mut selected, v("v2")).is_err());
        assert_eq!(selected["project"].id, "v1");
    }
    #[test]
    fn later_exact_pin_rebuilds_provisional_graph() {
        let mut a = v("a1");
        a.project_id = "a".into();
        let mut b2 = v("b2");
        b2.project_id = "b".into();
        let mut b1 = b2.clone();
        b1.id = "b1".into();
        let mut c = v("c1");
        c.project_id = "c".into();
        let mut graph = Graph {
            pinned: HashMap::from([("a".into(), a.clone())]),
            selected: HashMap::from([("a".into(), a), ("b".into(), b2), ("c".into(), c)]),
            queue: VecDeque::new(),
            deferred: VecDeque::from(["old-child".into()]),
        };
        assert!(graph.pin_and_rebuild(&b1).unwrap());
        assert!(graph.selected.is_empty());
        assert!(graph.deferred.is_empty());
        assert_eq!(graph.queue.iter().map(|v| v.id.as_str()).collect::<Vec<_>>(), vec!["a1", "b1"]);
        assert_eq!(graph.pinned["b"].id, "b1");
        let mut conflicting = b1.clone();
        conflicting.id = "b3".into();
        assert!(graph.pin_and_rebuild(&conflicting).is_err());
    }
    #[test]
    fn incompatibility_matches_the_exact_version_or_the_whole_project() {
        let incompatible = |version_id: Option<&str>, kind: &str| Dependency {
            version_id: version_id.map(String::from),
            project_id: Some("b".into()),
            file_name: None,
            dependency_type: kind.into(),
        };
        let mut a = v("a1");
        a.project_id = "a".into();
        let mut b = v("b1");
        b.project_id = "b".into();
        let with = |dependency: Dependency| {
            let mut a = a.clone();
            a.dependencies = vec![dependency];
            HashMap::from([("a".to_string(), a), ("b".to_string(), b.clone())])
        };

        assert!(has_incompatibility(&with(incompatible(None, "incompatible"))));
        assert!(has_incompatibility(&with(incompatible(Some("b1"), "incompatible"))));
        assert!(!has_incompatibility(&with(incompatible(Some("b2"), "incompatible"))));
        assert!(!has_incompatibility(&with(incompatible(None, "required"))));
        assert!(!has_incompatibility(&HashMap::new()));
    }
    fn version_json(id: &str, status: Option<&str>) -> serde_json::Value {
        let mut version = serde_json::json!({
            "id": id, "project_id": "p", "name": "N", "version_number": "1", "game_versions": [], "loaders": [],
            "files": [], "dependencies": []
        });
        if let Some(status) = status {
            version["status"] = status.into();
        }
        version
    }
    #[test]
    fn only_listed_versions_survive_the_status_filter() {
        let body = serde_json::to_vec(&serde_json::json!([
            version_json("listed", Some("listed")),
            version_json("draft", Some("draft")),
            version_json("archived", Some("archived")),
            version_json("unlisted", Some("unlisted")),
            version_json("unknown", None),
        ]))
        .unwrap();
        let ids: Vec<String> = parse_listed_versions(&body).unwrap().into_iter().map(|v| v.id).collect();
        assert_eq!(ids, ["listed"]);
    }
    #[test]
    fn version_lookup_answers_must_carry_the_requested_hash() {
        let carrying = |algorithm: &str, hash: &str| {
            let mut version = v("v1");
            version.files.push(File {
                hashes: BTreeMap::from([(algorithm.into(), hash.into())]),
                url: String::new(),
                filename: "a.jar".into(),
                primary: true,
                size: 1,
            });
            version
        };
        let found = HashMap::from([
            ("ABC".to_string(), carrying("sha512", "abc")),
            ("def".to_string(), carrying("sha1", "def")),
            ("ghi".to_string(), carrying("sha512", "other")),
            ("jkl".to_string(), Version { project_id: "../x".into(), ..carrying("sha512", "jkl") }),
        ]);
        let kept = carrying_their_hash(found, "sha512");
        assert_eq!(kept.keys().collect::<Vec<_>>(), ["abc"]);
    }
    #[test]
    fn only_the_modrinth_cdn_is_a_download_origin() {
        for url in [
            "http://cdn.modrinth.com/a",
            "https://localhost/a",
            "https://cdn.modrinth.com.evil/a",
            "https://cdn.modrinth.com:444/a",
            "https://user@cdn.modrinth.com/a",
        ] {
            assert!(download_url(url).is_err(), "{url}");
        }
        assert!(download_url("https://cdn.modrinth.com/data/a.jar").is_ok());
    }
    #[test]
    fn hashes_and_size_are_required() {
        let data = b"test";
        let digests = Digests::of(data);
        let hashes = BTreeMap::from([
            ("sha1".into(), digests.hex("sha1").unwrap()),
            ("sha512".into(), digests.hex("sha512").unwrap()),
        ]);
        assert!(verify(data, 4, &hashes).is_ok());
        assert!(verify(data, 3, &hashes).is_err());
        assert!(verify(b"evil", 4, &hashes).is_err());
        assert!(verify(data, 4, &BTreeMap::new()).is_err());
    }
}
