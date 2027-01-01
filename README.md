<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="branding/pumpkin-launcher/assets/lockup-light.svg">
    <img src="branding/pumpkin-launcher/assets/lockup.svg" alt="Pumpkin Launcher" width="420">
  </picture>
</p>

<p align="center">
  A desktop launcher for <strong>Minecraft: Java Edition</strong>.<br>
  Every instance is a small block model on your desk, with its worlds, mods and settings inside.
</p>

<p align="center">
  <a href="https://github.com/jonax1337/pumpkin-launcher/releases">Download Pumpkin Launcher</a>
  · <a href="LICENSE">Apache-2.0</a>
</p>

<p align="center">
  <img src="website/assets/launcher-home.png" alt="Pumpkin Launcher start screen with the block model of an instance" width="820">
</p>

## Download and install

Download the latest published app for your computer:

| Platform | Download | Install |
|---|---|---|
| Windows 10/11 (x64) | [Windows installer](https://github.com/jonax1337/pumpkin-launcher/releases/latest/download/Pumpkin.Launcher_x64-setup.exe) | Open the `.exe` and follow the installer. It installs for your Windows user. |
| Linux (x64) | [AppImage](https://github.com/jonax1337/pumpkin-launcher/releases/latest/download/Pumpkin.Launcher_amd64.AppImage) or [Debian/Ubuntu package](https://github.com/jonax1337/pumpkin-launcher/releases/latest/download/Pumpkin.Launcher_amd64.deb) | For AppImage, allow the file to run as a program in its file properties, then open it. For `.deb`, open it with your distribution's package installer. |
| macOS (Apple Silicon or Intel) | [Universal disk image](https://github.com/jonax1337/pumpkin-launcher/releases/latest/download/Pumpkin.Launcher_universal.dmg) | Open the `.dmg`, move Pumpkin Launcher to Applications, then open the app. |

If you use the [release page](https://github.com/jonax1337/pumpkin-launcher/releases/latest), expand **Assets** and choose one of these app packages. **Source code (zip)** and **Source code (tar.gz)** are for building the app, not installing it.

- **Windows:** needs [Microsoft WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/#download-section). The installer is not code-signed, so SmartScreen may warn. Only continue if you trust the download from this repository.
- **Linux:** needs WebKitGTK 4.1 to display the app and a Secret Service keyring (GNOME Keyring or KWallet) for Microsoft sign-in. On Debian/Ubuntu, prefer the `.deb` and your package installer, which can report missing system libraries. AppImage startup errors may need your distribution's WebKitGTK 4.1 runtime package; sign-in storage errors need an available, unlocked keyring. Package names differ between distributions. [Tauri's distribution-specific guidance](https://v2.tauri.app/start/prerequisites/#linux) also lists build tools: you do not need Rust, Node.js, compilers or development headers just to run a release. If startup or sign-in still fails, use the [browser help route](#help-and-privacy) below.
- **macOS:** the app is ad hoc signed, not notarized. If opening is blocked, follow [Apple's app approval guidance](https://support.apple.com/en-us/102445) only if you trust the download. Minecraft through 1.18.2 needs Rosetta 2 on Apple Silicon.

Pumpkin is still in beta. Linux and macOS packages have not yet been tried on real machines, so expect rough edges there.

## First steps

For a first game without mods:

1. Open Pumpkin and choose **Sign in with Microsoft**. Use an account that owns **Minecraft: Java Edition**; Bedrock alone is not enough. Complete sign-in in your browser, or choose **Use a code instead**.
2. At **Where do you start?**, choose **Plain Minecraft**, then **Create and play**. This creates a setup for the latest Minecraft release and starts it after downloading the required files.
3. Next time it is waiting on **Home**. Press **Play**.

An **instance** is a separate Minecraft setup with its own worlds, mods and settings. Pumpkin downloads Minecraft and the matching Java runtime automatically. You do not need to install Java or Minecraft separately.

If you already have an instance, open **New instance**. Under **Build your own**, pick the **Loader** layer and choose **No loader**, then **Create and play**. Fabric is preselected, so choose this explicitly for a game without mods. You can keep the suggested name and Minecraft version.

The exception: if your account has no Minecraft profile yet, open the official Minecraft Launcher once and choose a player name, then return to Pumpkin. The normal release requires a signed-in Microsoft Minecraft account before offline player names are available.

Already know what you want? Choose **A modpack** for a ready-made collection of mods, **A file** for a `.mrpack` or a CurseForge `.zip`, or the last entry to bring setups over from another launcher. A **loader** (such as Fabric or Forge) is the software that lets compatible mods run; a modpack normally chooses its loader and Minecraft version for you.

For later imports, use **Library > New instance > File** for `.mrpack` or CurseForge `.zip` packs, or **Another launcher** to copy an existing setup.

## Around the launcher

- **Home** shows one instance as a model, with **Play** below it.
- **Library** holds all your instances.
- **Discover** finds mods, packs and modpacks.
- **Skins** dresses your player.

Open an instance and its model comes apart into layers: looks on top, then mods, loader and Minecraft itself. Pick a layer to see only what belongs to it. Each landscape brings its own colors, by day and by night.

## Make it your own

- **Separate game setups:** Vanilla, Fabric, Forge, NeoForge and Quilt, with per-instance memory, Java, launch settings, landscape and notes. Search and organize your library into groups.
- **Launch environment:** per instance or for all instances, set environment variables, a wrapper command such as GameMode or MangoHud (with presets on Linux), and commands that run before launch and after exit. Modpacks, templates and imports never set them, and the commands run with your user rights, so enter only what you trust.
- **Mods and modpacks:** browse Modrinth content and CurseForge, FTB and Technic modpacks. Add your own mods, resource packs and shaders, choose active packs, save named on/off profiles for mods and shaders, and manage content updates.
- **Keep your saves:** back up and restore worlds, enable automatic backups, manage world datapacks and servers, or jump straight into a world on Minecraft 1.20+. Pack updates preserve worlds and your own changes.
- **Move and share:** import from Prism Launcher/MultiMC, Modrinth App, CurseForge App or ATLauncher without changing the source. Duplicate instances, export `.mrpack` files and reuse setups as templates.
- **Shortcuts and links:** create a desktop shortcut from an instance's **⋮ > Create desktop shortcut** to start it with a double click; its icon shows the instance's landscape. A `pumpkin://launch/<instance id>` link from anywhere else always asks before starting, and `pumpkin://install/modrinth/<type>/<slug>` opens a Modrinth project to install. On Windows and Linux, **Settings > Game > Connections** can also route Modrinth and CurseForge install links to Pumpkin Launcher; this is off by default because it replaces other apps' handlers.
- **Skins and screenshots:** manage skins and capes, preview them in 3D, and browse each instance's screenshots.
- **Comfort settings:** German and English, adjustable text size, reduced motion, a day and a night look that can follow your system, keyboard shortcuts (`?` shows them, `Ctrl+K`, `Cmd+K` on macOS, opens a search across instances, pages and actions), page-specific right-click menus and optional Discord Rich Presence, off by default.
- **Updates and troubleshooting:** available launcher updates stay visible in the title bar and signed updates install only when you choose, not while a game or task is running. Instance logs and crash hints help when a game fails to start. After a crash, the instance explains common causes found in the crash report or log, such as too little memory, a wrong Java version or a missing mod, and offers a one-click fix where there is one.
- **Announcements:** read the [GitHub announcements](https://github.com/jonax1337/pumpkin-launcher/discussions/categories/announcements) inside the launcher. The title bar shows a bell with the number of unread loaded posts; selecting a post marks it read. Read/unread status stays on this device across restarts. Older posts load on demand, and GitHub sign-in is not required.

To preserve or move saves:

- **Back up or restore a world:** open the instance's **Worlds** tab, then the world's **⋮ > Back up now** or, in its backups, **Restore**. Restore creates a new world instead of overwriting an existing one.
- **Export a setup with saves:** use the instance's **⋮ > Export…** and choose what to include in the `.mrpack`. **Worlds (`saves`)** is optional and not selected by default. This is not a full instance backup; historical world backups are excluded.
- **Before deleting an instance:** deletion also deletes its backups. If it has any, choose **Export backups first** in the deletion dialog before confirming.

This guide describes the version in this branch. Download links above follow the latest published release and become available for a version only after its installer pipeline succeeds and the release is published. See the [Changelog](CHANGELOG.md) for version-specific changes and historical limits.

## Help and privacy

Open **Settings > About**. Choose **Report a bug** for a GitHub issue or **Questions and ideas** for the discussions. **Diagnostics > Copy** copies launcher version, system and instance details for your report without account names or file paths. Include what you tried and the exact error.

If Pumpkin will not open, use [Discussions in your browser](https://github.com/jonax1337/pumpkin-launcher/discussions); you do not need the app to ask for help. For Linux startup or sign-in failures, include your distribution and version, the package used (`.deb` or AppImage) and the exact error. Use **Settings > About** only if the app opens.

For a game crash, open **Library > your instance > Log > Share** and choose **Upload** after reading the notice. This uploads the cleaned last-start log or crash report to mclo.gs and shows its link. Anyone with the link can read it; your player name remains visible. Review the log before sharing. **Copy system details** in the log's **⋮** menu also includes that instance's mod list.

Report security problems privately as described in [SECURITY.md](.github/SECURITY.md).

Pumpkin has no trackers or telemetry. **Settings > About > Privacy** explains which services each feature contacts.
Microsoft refresh tokens (credentials that keep you signed in) stay in the operating system's secure password storage: Windows Credential Manager, macOS Keychain or a Linux keyring. With Java 9 or newer the launcher passes Minecraft its arguments, including the access token (a short-lived game sign-in credential), in a temporary file in its cache folder (owner-only permissions on Linux and macOS, the access rules of your user profile on Windows) and deletes it seconds after the start; on Windows this needs plain ASCII paths and arguments. Otherwise, such as with Java 8 for older Minecraft versions, local programs that can inspect the game's command line may see the token while Minecraft runs.
Mods and modpacks are not scanned for malware: install content only from authors you trust.

## Contributing and license

Development setup and commands are in [CONTRIBUTING.md](CONTRIBUTING.md).
Pumpkin Launcher is released under the [Apache License 2.0](LICENSE).

Pumpkin Launcher is not affiliated with, endorsed by, or associated with Mojang, Microsoft, or Modrinth.
"Minecraft" is a trademark of Mojang Synergies AB.

Last updated: 2026-12-30.
