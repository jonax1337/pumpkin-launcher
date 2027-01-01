import { useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Screen, sheetWidth, TOP } from "@/app/Screen";
import { ErrorBox } from "@/components/ErrorBox";
import { useFileDrop } from "@/hooks/useFileDrop";
import { useOnline } from "@/hooks/useOnline";
import {
  useAddSkin, useSaveActiveSkin, useSkinLibrary, useSkinProfile, useUpdateSkin,
} from "@/hooks/useSkins";
import { useI18n } from "@/i18n";
import { Button, ContextMenu, Empty, Icon, Menu, Note, Sheet, SheetHead, SheetScroll, type MenuEntry } from "@/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { standardSkin } from "@/lib/paintSkin";
import { toastError } from "@/lib/toast";
import type { Cape, LibrarySkin } from "@/lib/types";
import { FIGURE_SIZE } from "@/stage/figure";
import type { StageSpec } from "@/stage/StageProvider";
import { startMsLogin } from "@/store/accountUi";
import { useUsableAccount } from "@/store/offline";
import { rejectedFileToast } from "./detail/dropFiles";
import { FigureShot } from "./skins/FigureShot";
import { SkinDialogs, type SkinDialog } from "./skins/SkinDialogs";
import { SkinLibrary, SkinLibrarySkeleton } from "./skins/SkinLibrary";
import { isWorn, outfitChange, wornEntry } from "./skins/skinLooks";
import { SkinCapes, SkinModel } from "./skins/SkinOutfit";
import { SkinWho, type SkinAction } from "./skins/SkinWho";
import { useFigureFacing } from "./skins/useFigureFacing";
import { useLibraryEntries, useWornSkin } from "./skins/useLibraryEntries";
import { useSkinPixels } from "./skins/useSkinPixels";
import { useTurnKeys } from "./skins/useTurnKeys";
import { useWearOutfit, wornMessage } from "./skins/useWearOutfit";
import "./skins/skins.css";

/** Abstand der Figur zur Titelleiste und zum Namen. */
const FIGURE_GAP = 28;
const FIGURE_FOOT = 12;
/** Höhe von Name und Aktionen samt Rand, solange sie noch nicht da sind; wie `.skins-still` in skins.css. */
const WHO_ZONE = 280;
/** In der Adresse für „ohne Umhang“. */
const NO_CAPE = "ohne";

const isPng = (path: string) => path.toLowerCase().endsWith(".png");

/** Die Figur auf dem Sockel, mittig im Raum links vom Bogen und über dem Namen. */
function figureStage(model: StageSpec["model"], who: () => HTMLElement | null, turn: number): StageSpec {
  const floor = (height: number) => who()?.getBoundingClientRect().top ?? height - WHO_ZONE;
  const size = (w: number, h: number) => Math.min((floor(h) - TOP - FIGURE_GAP) / FIGURE_SIZE.height, (w - sheetWidth(w)) * 1.5);
  return { model, turn, size, x: (w) => (w - sheetWidth(w)) / 2, y: (w, h) => floor(h) - FIGURE_FOOT - size(w, h) * FIGURE_SIZE.down };
}

/** Skins: die Figur auf dem Sockel, daneben Bibliothek, Modell und Umhänge. Wählen probiert an, „Anziehen“ sehen die anderen. */
export function SkinsPage() {
  const { t } = useI18n();
  const online = useOnline();
  const active = useUsableAccount();
  const account = active?.kind === "microsoft" ? active : null;

  const library = useSkinLibrary();
  // Was „Anziehen“ selbst sichert, kommt hinten an: Vorn rückte jede Kachel unter dem Zeiger einen Platz weiter.
  const [appended, setAppended] = useState<string[]>([]);
  const { entries, reading } = useLibraryEntries(library.data, appended);
  const profile = useSkinProfile(account?.id ?? null);
  const wornSkin = profile.data?.skin;
  const { worn, reading: readingWorn } = useWornSkin(wornSkin);

  const [params, setParams] = useSearchParams();
  const setChoice = (name: "skin" | "umhang", value: string | null) =>
    setParams((current) => {
      if (value === null) current.delete(name);
      else current.set(name, value);
      return current;
    }, { replace: true });

  // Die Wahl in der Adresse, sonst was das Konto trägt, auch wenn die Bibliothek es nicht kennt; ohne beides die Standardfigur.
  const picked = entries.find((entry) => entry.skin.id === params.get("skin"));
  const deciding = library.isLoading || reading || profile.isLoading || readingWorn;
  const entry = picked ?? (deciding ? undefined : (wornEntry(entries, worn) ?? (profile.data ? undefined : entries[0])));
  const look = entry
    ? { name: entry.skin.name, src: entry.src, variant: entry.skin.variant, worn: isWorn(entry, worn) }
    : !deciding && (profile.data || !account)
      ? { name: t(wornSkin ? "skins.yourSkin" : "skins.standardSkin"), src: wornSkin?.url ?? standardSkin(), variant: wornSkin?.variant ?? "classic", worn: true }
      : undefined;

  const capes = account ? profile.data?.capes : undefined;
  const wornCape = capes?.find((cape) => cape.active);
  const wantedCape = params.get("umhang");
  const cape = wantedCape === NO_CAPE ? undefined : (capes?.find((c) => c.id === wantedCape) ?? wornCape);
  const wearing = account !== null && look !== undefined && look.worn && cape?.id === wornCape?.id;

  // ---------- Figur ----------
  const who = useRef<HTMLElement>(null);
  const { facing, turn, showCape, onStage } = useFigureFacing();
  useTurnKeys(turn);
  const figure = useSkinPixels(look?.src);
  const figureCape = useSkinPixels(cape?.url);
  const stage = look && figure
    ? figureStage(
        { skin: figure.pixels, slim: look.variant === "slim", cape: figureCape?.pixels, id: `${figure.src}|${figureCape?.src ?? ""}` },
        () => who.current,
        facing,
      )
    : null;

  // ---------- Aktionen ----------
  const [dialog, setDialog] = useState<SkinDialog | null>(null);
  const add = useAddSkin();
  const save = useSaveActiveSkin();
  const rescue = useSaveActiveSkin(({ id }) => {
    if (!library.data?.some((skin) => skin.id === id)) setAppended((ids) => [...ids, id]);
  });
  const update = useUpdateSkin();
  const wear = useWearOutfit();
  const [picking, setPicking] = useState(false);
  const adding = add.isPending || picking;

  const pickSkin = (skin: LibrarySkin) => setChoice("skin", skin.id);
  const pickCape = (next: Cape | undefined) => {
    setChoice("umhang", next?.id ?? NO_CAPE);
    // Einen Umhang sieht man von hinten.
    showCape(next !== undefined);
  };
  const addFile = (path: string) => add.mutate(path, { onSuccess: pickSkin });

  async function pickFile() {
    setPicking(true);
    try {
      const [path] = await api.pickPaths({ filters: [{ name: t("pages.skins.fileDialogSkin"), extensions: ["png"] }] });
      if (path) addFile(path);
    } finally {
      setPicking(false);
    }
  }

  async function putOn() {
    if (!account || !look) return;
    let before = entries.find((e) => isWorn(e, worn))?.skin ?? (profile.data && !wornSkin ? null : undefined);
    // Ein getragener Skin, den die Bibliothek nicht kennt, wäre danach weg. Lässt er sich nicht sichern, bleibt er an.
    if (!look.worn && before === undefined && wornSkin) before = await rescue.mutateAsync({ accountId: account.id, name: account.username });
    const { change, undo } = outfitChange(
      { skin: look.worn ? undefined : entry?.skin, capeId: cape?.id ?? null },
      { skin: before, capeId: wornCape?.id ?? null },
    );
    wear.mutate({ accountId: account.id, change, undo, message: wornMessage(change, capes ?? []) });
  }

  function keepWorn() {
    if (!account) return;
    save.mutate(
      { accountId: account.id, name: account.username },
      {
        onSuccess: (skin) => {
          pickSkin(skin);
          setDialog({ kind: "rename", skin });
        },
      },
    );
  }

  const addMenu: MenuEntry[] = [
    {
      id: "file", text: t("skins.fromFile"), icon: "file", disabled: !api.capabilities.pickPaths || adding,
      onSelect: () => void pickFile().catch(toastError),
    },
    { id: "player", text: t("skins.fromPlayer"), icon: "user", disabled: !online, onSelect: () => setDialog({ kind: "player" }) },
  ];
  const pageMenu: MenuEntry[] = [
    ...addMenu,
    "-",
    { id: "refresh", text: t("ui.context.refresh"), icon: "refresh", disabled: library.isFetching, onSelect: () => void library.refetch() },
  ];
  const renameItem = (skin: LibrarySkin): MenuEntry =>
    ({ id: "rename", text: t("common.rename"), icon: "edit", onSelect: () => setDialog({ kind: "rename", skin }) });
  const deleteItem = (skin: LibrarySkin): MenuEntry =>
    ({ id: "delete", text: t("common.delete"), icon: "trash", bad: true, onSelect: () => setDialog({ kind: "delete", skin }) });
  const figureMenu: MenuEntry[] = [
    ...(entry ? [renameItem(entry.skin)] : []),
    ...(account && wornSkin
      ? [{ id: "default", text: t("pages.skins.useDefault"), icon: "user", disabled: !online, onSelect: () => setDialog({ kind: "reset", accountId: account.id }) } satisfies MenuEntry]
      : []),
    ...(entry ? ["-" as const, deleteItem(entry.skin)] : []),
  ];

  // Ohne Konto steht dort die Anmeldung; gespeichert wird nur ein getragener Skin, den die Bibliothek noch nicht kennt.
  const action: SkinAction = !account ? "signIn" : !wearing ? "wear" : !entry && wornSkin ? "keep" : "worn";

  const dragging = useFileDrop(true, (paths) => {
    for (const path of paths) (isPng(path) ? addFile(path) : rejectedFileToast(path, t("pages.skins.dropAllowed")));
  });

  const empty = library.data?.length === 0;
  const outfit = look && (
    <div className="skins-outfit">
      {!empty && (
        <SkinModel
          value={look.variant}
          onChange={entry && ((variant) => {
            pickSkin(entry.skin);
            update.mutate({ id: entry.skin.id, name: entry.skin.name, variant });
          })}
        />
      )}
      <SkinCapes hasAccount={account !== null} capes={capes} chosen={cape?.id} skin={look} onPick={pickCape} />
    </div>
  );

  return (
    <Screen layout="sheet" stage={stage}>
      {/* Immer dieselbe Überschrift: Sie hat nach dem Seitenwechsel den Fokus, auch während die Figur noch lädt. */}
      <SkinWho
        ref={who}
        name={look?.name ?? t("ui.nav.skins")}
        ready={look !== undefined}
        hasAccount={account !== null}
        wearing={wearing}
        action={action}
        pending={wear.isPending || rescue.isPending || save.isPending}
        offline={!online}
        menu={figureMenu}
        onSignIn={() => void startMsLogin()}
        onWear={() => void putOn().catch(() => undefined)}
        onKeep={keepWorn}
        onTurn={() => turn(Math.PI)}
      />
      {!onStage && look && (
        <div className="skins-still">
          <FigureShot src={look.src} variant={look.variant} capeSrc={cape?.url} back={Math.cos(facing) < 0} />
        </div>
      )}
      <ContextMenu items={pageMenu}>
        <Sheet className="skins-sheet" aria-label={t("ui.nav.skins")}>
          {!online && <Note tone="warn" icon="offline">{t("skins.offline")}</Note>}
          {online && profile.error && (
            <Note tone="bad" role="alert" actions={<Button icon="refresh" onClick={() => void profile.refetch()}>{t("common.retry")}</Button>}>
              <b>{t("pages.skins.loadErrorTitle")}</b> {errorMessage(profile.error)}
            </Note>
          )}
          {library.error ? (
            <SheetScroll>
              <ErrorBox title={t("skins.libraryError")} error={library.error} onRetry={() => void library.refetch()} />
            </SheetScroll>
          ) : empty ? (
            <SheetScroll className="skins-list">
              <Empty
                title={t("pages.skins.emptyTitle")}
                action={<Menu align="start" items={addMenu} trigger={<Button look={account ? "strong" : "plain"} icon="plus">{t("pages.skins.addSkin")}</Button>} />}
              >
                {t("skins.emptyBody")}
              </Empty>
            </SheetScroll>
          ) : (
            <>
              <SheetHead>
                <h2>{t("ui.nav.skins")}</h2>
                <Menu items={addMenu} trigger={<Button icon="plus" disabled={adding}>{t("common.add")}</Button>} />
              </SheetHead>
              <SheetScroll className="skins-list">
                {library.data ? (
                  <SkinLibrary
                    entries={entries}
                    worn={worn}
                    chosen={entry?.skin.id}
                    menuOf={(skin) => [renameItem(skin), "-", deleteItem(skin)]}
                    onPick={(id) => setChoice("skin", id)}
                  />
                ) : (
                  <SkinLibrarySkeleton />
                )}
              </SheetScroll>
            </>
          )}
          {!library.error && (!empty || (capes?.length ?? 0) > 0) && outfit}
          {dragging && (
            <div className="skins-drop" aria-hidden>
              <Icon name="download" size={30} />
              <b>{t("detail.drop.releaseToAdd")}</b>
              <span>{t("pages.skins.dropAllowed")}</span>
            </div>
          )}
        </Sheet>
      </ContextMenu>
      <SkinDialogs dialog={dialog} onAdded={pickSkin} onReset={() => setChoice("skin", null)} onClose={() => setDialog(null)} />
    </Screen>
  );
}
