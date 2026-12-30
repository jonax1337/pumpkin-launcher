import { Fragment, useState } from "react";
import { JavaChooser, MemoryChooser, MinMemoryChooser } from "@/components/common";
import { useForeignLinks, useSetForeignLinks } from "@/hooks/useForeignLinks";
import { useMemory } from "@/hooks/useMemory";
import { useI18n } from "@/i18n";
import { Button, Dialog, DialogClose, Flag, Option, Select, Switch, TextField, toastUndo } from "@/ui";
import { copyWithToast } from "@/lib/clipboard";
import { blurOnEnter } from "@/lib/dom";
import { formatMemory, memoryTooHigh } from "@/lib/format";
import { JVM_PRESETS, presetArgs, type JvmPreset } from "@/lib/jvm";
import { WindowChooser } from "@/pages/detail/settings/WindowChooser";
import { useTextDraft } from "@/pages/detail/settings/useTextDraft";
import { useSettings, type LauncherOnPlay } from "@/store/settings";

export type RowProps = { label: string };

/** Darüber bringt mehr Arbeitsspeicher Minecraft nichts mehr. */
const MORE_IS_NO_HELP_MB = 12 * 1024;

/** Was zum gewählten Arbeitsspeicher zu sagen ist; zu viel für den PC warnt mit Symbol. */
function useMemoryHint() {
  const { t } = useI18n();
  const chosen = useSettings((s) => s.memoryMb);
  const { total } = useMemory();
  if (chosen == null) return t("settings.memory.fitsMost");
  const ram = total == null ? undefined : formatMemory(total);
  if (total != null && memoryTooHigh(chosen, total)) {
    return <Flag tone="warn" icon="warn">{t("components.memory.tooHigh", { ram: ram! })}</Flag>;
  }
  if (chosen > MORE_IS_NO_HELP_MB) return t("settings.memory.moreIsNoHelp");
  return ram && t("settings.memory.pcHas", { ram });
}

export function MemoryRow({ label }: RowProps) {
  const memoryMb = useSettings((s) => s.memoryMb);
  const set = useSettings((s) => s.set);
  const { auto } = useMemory();
  const hint = useMemoryHint();
  return (
    <Option
      className="settings-memory"
      label={<>{label}<output className="settings-value">{formatMemory(memoryMb ?? auto)}</output></>}
      hint={hint}
    >
      <MemoryChooser name="settings-memory" value={memoryMb} onChange={(mb) => set({ memoryMb: mb })} autoText="" help={false} />
    </Option>
  );
}

export function MinMemoryRow({ label }: RowProps) {
  const { t } = useI18n();
  const value = useSettings((s) => s.minMemoryMb);
  const set = useSettings((s) => s.set);
  return (
    <Option label={label}>
      <MinMemoryChooser value={value} onChange={(mb) => set({ minMemoryMb: mb })} autoLabel={t("components.memory.auto")} />
    </Option>
  );
}

export function JavaRow({ label }: RowProps) {
  const { t } = useI18n();
  const javaPath = useSettings((s) => s.javaPath);
  const set = useSettings((s) => s.set);
  return (
    <Option label={label} hint={t("settings.java.versionHint")}>
      <JavaChooser name="settings-java" value={javaPath} onChange={(path) => set({ javaPath: path })} fallback={t("components.memory.auto")} />
    </Option>
  );
}

/** Eigener Text der Java-Argumente; er speichert beim Verlassen des Felds oder der Seite. */
function OwnArguments() {
  const { t } = useI18n();
  // Früher war das Feld mehrzeilig: Ein einzeiliges würde Umbrüche streichen und Argumente zusammenkleben.
  const saved = useSettings((s) => s.jvmArgs).replace(/[\r\n]+/g, " ");
  const set = useSettings((s) => s.set);
  const draft = useTextDraft(saved, (jvmArgs) => set({ jvmArgs }));
  return (
    <TextField
      className="settings-command"
      aria-label={t("settings.jvm.own")}
      placeholder="-XX:+UseG1GC"
      value={draft.value}
      onChange={(e) => draft.setValue(e.target.value)}
      onBlur={draft.flush}
      onKeyDown={blurOnEnter}
    />
  );
}

/** Was eine Vorgabe an Java weitergibt, zum Nachlesen und Kopieren. */
function ArgumentsDialog({ title, preset, onClose }: { title: string; preset: Exclude<JvmPreset, "custom">; onClose: () => void }) {
  const { t } = useI18n();
  const args = presetArgs(preset, "");
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={title}
      footer={
        <>
          <Button icon="copy" onClick={() => copyWithToast(args.join(" "), t("settings.jvm.copied"))}>{t("common.copy")}</Button>
          <DialogClose>{t("common.close")}</DialogClose>
        </>
      }
    >
      <p className="sub">{t(`settings.jvm.${preset}Note`)}</p>
      <p className="settings-arguments">{args.map((arg) => <Fragment key={arg}><span>{arg}</span> </Fragment>)}</p>
    </Dialog>
  );
}

export function JvmRow({ label }: RowProps) {
  const { t } = useI18n();
  const preset = useSettings((s) => s.jvmPreset);
  const set = useSettings((s) => s.set);
  const [showing, setShowing] = useState(false);
  return (
    <Option label={label}>
      {preset === "custom" ? <OwnArguments /> : <Button look="bare" onClick={() => setShowing(true)}>{t("settings.view")}</Button>}
      <Select
        ariaLabel={label}
        value={preset}
        options={JVM_PRESETS.map((value) => ({ value, label: t(`settings.jvm.${value}`) }))}
        onChange={(jvmPreset) => set({ jvmPreset })}
      />
      {showing && preset !== "custom" && <ArgumentsDialog title={label} preset={preset} onClose={() => setShowing(false)} />}
    </Option>
  );
}

export function WindowRow({ label }: RowProps) {
  const { t } = useI18n();
  const gameWindow = useSettings((s) => s.window);
  const set = useSettings((s) => s.set);
  return (
    <Option label={label}>
      <WindowChooser name="settings-window" value={gameWindow} onChange={(next) => set({ window: next })} defaultLabel={t("settings.window.asMinecraft")} />
    </Option>
  );
}

const ON_PLAY: LauncherOnPlay[] = ["keep", "minimize", "close"];

export function OnPlayRow({ label }: RowProps) {
  const { t } = useI18n();
  const mode = useSettings((s) => s.launcherOnPlay);
  const set = useSettings((s) => s.set);
  return (
    <Option
      label={label}
      hint={
        mode === "close" ? <Flag tone="warn" icon="warn">{t("settings.onPlay.untracked")}</Flag>
          : mode === "minimize" && t("settings.onPlay.comesBack")
      }
    >
      <Select
        ariaLabel={label}
        value={mode}
        options={ON_PLAY.map((value) => ({ value, label: t(`settings.onPlay.${value}`) }))}
        onChange={(launcherOnPlay) => set({ launcherOnPlay })}
      />
    </Option>
  );
}

export function DiscordRow({ label }: RowProps) {
  const { t } = useI18n();
  const enabled = useSettings((s) => s.discordPresence);
  const set = useSettings((s) => s.set);
  return (
    <Option label={label} hint={t("settings.discord.hint")}>
      <Switch label={label} checked={enabled} onChange={(discordPresence) => set({ discordPresence })} />
    </Option>
  );
}

/** Der Schalter zeigt, was das System meldet, nicht eine gemerkte Einstellung. */
export function LinksRow({ label }: RowProps) {
  const { t } = useI18n();
  const foreign = useForeignLinks();
  const set = useSetForeignLinks();
  return (
    <Option label={label} hint={t("settings.links.hint")}>
      <Switch label={label} checked={foreign.data ?? false} disabled={foreign.isPending || set.isPending} onChange={(on) => set.mutate(on)} />
    </Option>
  );
}

/** Setzt die Einstellungen zum Spiel auf Anfang und bietet den Weg zurück. */
function resetGame(done: string) {
  const before = useSettings.getState();
  before.reset();
  const after = useSettings.getState();
  const changed = Object.fromEntries(Object.entries(before).filter(([key, value]) => after[key as keyof typeof after] !== value));
  toastUndo(done, () => useSettings.setState(changed));
}

export function ResetRow({ label }: RowProps) {
  const { t } = useI18n();
  return (
    <Option label={label} hint={t("settings.reset.hint")}>
      <Button onClick={() => resetGame(t("settings.reset.done"))}>{t("settings.reset.button")}</Button>
    </Option>
  );
}
