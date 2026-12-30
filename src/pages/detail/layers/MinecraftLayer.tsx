import { useState } from "react";
import { MemoryHelp, MemorySlider, MinMemoryChooser, JavaChooser } from "@/components/common";
import { useInstallPercent } from "@/components/play/installPercent";
import { useCommitOnUnmount } from "@/hooks/useCommitOnUnmount";
import { useMemory } from "@/hooks/useMemory";
import { useInstall } from "@/hooks/usePlay";
import { useI18n, type TKey } from "@/i18n";
import { Button, Dialog, DialogActions, LabeledField, Menu, Option, PickButton, Progress, SheetScroll, TextArea, TextButton, type MenuEntry } from "@/ui";
import { formatMemory, MB_PER_GB, memoryAdvice } from "@/lib/format";
import { JVM_PRESETS, presetArgs, splitArgs, type JvmPreset } from "@/lib/jvm";
import type { Instance } from "@/lib/types";
import { useSettings } from "@/store/settings";
import { useBusyReason, useInstanceBusyReason } from "../guards";
import { useSaveInstance } from "../settings/useSaveInstance";
import { AddLoaderDialog } from "./LoaderLayer";
import { VersionDialog } from "./VersionDialog";
import "./layers.css";

/** Darunter wird es mit vielen Mods eng; so viel bietet „Übernehmen“ dann an. */
const MANY_MODS_GB = 8;

const PRESET_NAMES: Record<JvmPreset, TKey> = {
  balanced: "settings.jvm.balanced",
  lowLatency: "settings.jvm.lowLatency",
  custom: "settings.jvm.custom",
};

/** Schicht Minecraft: Spielversion, Arbeitsspeicher, Java und Spieldateien. */
export function MinecraftLayer({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const locked = useInstanceBusyReason(instance.id) !== null;
  const busy = useBusyReason(instance.id);
  const save = useSaveInstance(instance);
  const globalJava = useSettings((s) => s.javaPath);
  const globalMin = useSettings((s) => s.minMemoryMb);
  const [dialog, setDialog] = useState<"version" | "loader" | null>(null);
  return (
    <SheetScroll>
      <Option label={t("instanceSettings.version")}>
        <b>{instance.minecraftVersion}</b>
        <Button disabled={!!busy} title={busy ?? undefined} onClick={() => setDialog("version")}>{t("instanceSettings.change")}</Button>
      </Option>
      <MemoryRow instance={instance} locked={locked} />
      <Option label={t("instanceSettings.reserve")}>
        <MinMemoryChooser
          value={instance.minMemoryMb}
          disabled={locked}
          autoLabel={globalMin == null ? t("components.memory.auto") : t("instanceSettings.asLauncherValue", { value: formatMemory(globalMin) })}
          onChange={(minMemoryMb) => save({ minMemoryMb })}
        />
      </Option>
      <Option label="Java">
        <JavaChooser
          name="instance-java"
          value={instance.javaPath ?? ""}
          disabled={locked}
          fallback={globalJava ? t("instanceSettings.asLauncher") : t("components.memory.auto")}
          onChange={(path) => save({ javaPath: path || null })}
        />
      </Option>
      <JvmRow instance={instance} locked={locked} />
      <RepairRow instance={instance} locked={locked} />
      {dialog === "version" && <VersionDialog instance={instance} onAddLoader={() => setDialog("loader")} onClose={() => setDialog(null)} />}
      {dialog === "loader" && <AddLoaderDialog instance={instance} onClose={() => setDialog(null)} />}
    </SheetScroll>
  );
}

/** Der Regler zeigt, was gilt; ein eigener Wert entsteht erst, wenn man ihn bewegt. */
function MemoryRow({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const { value: launcherMb, total, max } = useMemory();
  const launcherChoice = useSettings((s) => s.memoryMb);
  const save = useSaveInstance(instance);
  const [draft, setDraft] = useState<number | null>(null);
  const [saved, setSaved] = useState(instance.memoryMb);
  if (saved !== instance.memoryMb) {
    setSaved(instance.memoryMb);
    setDraft(null);
  }
  const shown = draft ?? instance.memoryMb ?? launcherMb;
  const commit = () => {
    if (draft !== null && draft !== instance.memoryMb) save({ memoryMb: draft });
  };
  useCommitOnUnmount(commit);
  const modCount = instance.mods.filter((m) => m.kind === "mod" && m.enabled).length;
  const manyMb = MANY_MODS_GB * MB_PER_GB;
  const recommend = total != null && max >= manyMb && shown < manyMb && memoryAdvice(shown / MB_PER_GB, modCount) === "manyMods";
  return (
    <Option
      label={t("ui.memory.label")}
      hint={
        <>
          {recommend ? t("instanceSettings.memory.recommended", { gb: MANY_MODS_GB, total: formatMemory(total) }) : <MemoryHelp value={shown} modCount={modCount} />}
          {instance.memoryMb !== null && !locked && (
            <>
              {" "}
              <TextButton onClick={() => save({ memoryMb: null })}>
                {t(launcherChoice === null ? "instanceSettings.memory.backToAuto" : "instanceSettings.memory.backToLauncher")}
              </TextButton>
            </>
          )}
        </>
      }
    >
      {recommend && <Button look="bare" disabled={locked} onClick={() => save({ memoryMb: manyMb })}>{t("instanceSettings.apply")}</Button>}
      <MemorySlider mb={shown} disabled={locked} onChange={setDraft} onCommit={commit} />
    </Option>
  );
}

/** Welcher Vorgabe die eigenen Argumente entsprechen; ohne eigene gilt die des Launchers. */
function jvmKind(args: string[]): JvmPreset | "launcher" {
  if (!args.length) return "launcher";
  const text = args.join(" ");
  return JVM_PRESETS.find((preset) => preset !== "custom" && presetArgs(preset, "").join(" ") === text) ?? "custom";
}

function JvmRow({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const save = useSaveInstance(instance);
  const launcherPreset = useSettings((s) => s.jvmPreset);
  const launcherText = useSettings((s) => s.jvmArgs);
  const [editing, setEditing] = useState(false);
  const kind = jvmKind(instance.jvmArgs);
  const effective = kind === "launcher" ? launcherPreset : kind;
  const ownText = kind === "launcher" ? launcherText : instance.jvmArgs.join(" ");
  const items: MenuEntry[] = [
    { id: "launcher", text: t("instanceSettings.asLauncherValue", { value: t(PRESET_NAMES[launcherPreset]) }), checked: kind === "launcher", onSelect: () => save({ jvmArgs: [] }) },
    "-",
    ...(["balanced", "lowLatency"] as const).map((preset) => ({
      id: preset, text: t(PRESET_NAMES[preset]), checked: kind === preset, onSelect: () => save({ jvmArgs: presetArgs(preset, "") }),
    })),
    { id: "custom", text: t("settings.jvm.custom"), checked: kind === "custom", onSelect: () => setEditing(true) },
  ];
  return (
    <Option label={t("instanceSettings.jvm.label")} hint={effective === "custom" && <span className="code layer-args">{ownText || t("instanceSettings.jvm.none")}</span>}>
      <Menu items={items} trigger={<PickButton disabled={locked} value={<><span className="sr">{t("instanceSettings.jvm.label")}: </span>{t(PRESET_NAMES[effective])}</>} />} />
      {editing && <JvmDialog initial={instance.jvmArgs.join(" ")} onSave={(jvmArgs) => save({ jvmArgs })} onClose={() => setEditing(false)} />}
    </Option>
  );
}

function JvmDialog({ initial, onSave, onClose }: { initial: string; onSave: (args: string[]) => void; onClose: () => void }) {
  const { t } = useI18n();
  const [text, setText] = useState(initial);
  const confirm = () => {
    onSave(splitArgs(text));
    onClose();
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={t("instanceSettings.jvm.title")} width={640} footer={<DialogActions confirm={t("instanceSettings.apply")} onConfirm={confirm} />}>
      <LabeledField label={t("instanceSettings.jvm.label")} hint={t("detail.settings.jvmOptionsHint")}>
        {(field) => <TextArea {...field} className="code" rows={4} spellCheck={false} placeholder="-XX:+UseZGC" value={text} onChange={(e) => setText(e.target.value)} />}
      </LabeledField>
    </Dialog>
  );
}

function RepairRow({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const install = useInstall();
  const percent = useInstallPercent(instance);
  return (
    <Option label={t("instanceSettings.files")} hint={t("instanceSettings.files.hint")}>
      {percent !== null && <Progress value={percent} label={t("detail.settings.repairProgress")} className="w-[120px]" />}
      <Button disabled={locked || install.isPending} onClick={() => install.mutate(instance)}>
        {install.isPending ? t("detail.settings.repairing") : t("detail.settings.repairLabel")}
      </Button>
    </Option>
  );
}
