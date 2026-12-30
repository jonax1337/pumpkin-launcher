import { useId, useState, type ReactNode } from "react";
import { useI18n, t } from "@/i18n";
import { useJavaInstalls } from "@/hooks/useJavaInstalls";
import { useMemory } from "@/hooks/useMemory";
import { Button, Dialog, DialogActions, Flag, LabeledField, Menu, PickButton, Segments, Select, Slider, TextField, type MenuEntry } from "@/ui";
import { api } from "@/lib/api";
import { formatMemory, formatPlaytime, MB_PER_GB, memoryAdvice, memoryTooHigh } from "@/lib/format";
import { platform } from "@/lib/platform";
import { toastError } from "@/lib/toast";
import { LOADER_LABELS, type Instance, type JavaInstall } from "@/lib/types";

/** „Fabric 1.21.4“; ohne Loader „Minecraft 1.21.4“. */
export const loaderLine = (i: Pick<Instance, "loader" | "minecraftVersion">) =>
  `${i.loader === "vanilla" ? "Minecraft" : LOADER_LABELS[i.loader]} ${i.minecraftVersion}`;

/** „37 Std. gespielt“; ohne Spielzeit leer. Reine Funktion, deshalb Modul-`t` ohne Hook. */
export const playtimeLine = (i: Pick<Instance, "playtimeSecs">) =>
  i.playtimeSecs > 0 ? t("components.playtime.played", { time: formatPlaytime(i.playtimeSecs) }) : "";

/** Mehr bietet der Regler nicht an. */
const SLIDER_MAX_GB = 16;

/** Ganze GB, die der Regler zeigt: mindestens 1. */
const toGb = (mb: number) => Math.max(1, Math.round(mb / MB_PER_GB));

/** Regler für den Arbeitsspeicher in ganzen GB, bis zu dem, was der PC übrig hat. Gelesen und gemeldet werden MB. */
export function MemorySlider({ mb, onChange, onCommit, disabled }: {
  mb: number; onChange: (mb: number) => void; onCommit?: () => void; disabled?: boolean;
}) {
  const { t } = useI18n();
  const { max } = useMemory();
  return (
    <Slider
      value={toGb(mb)}
      min={1}
      max={Math.max(1, Math.min(SLIDER_MAX_GB, Math.floor(max / MB_PER_GB)))}
      label={t("ui.memory.label")}
      format={(gb) => formatMemory(gb * MB_PER_GB)}
      disabled={disabled}
      onChange={(gb) => onChange(gb * MB_PER_GB)}
      onCommit={onCommit}
    />
  );
}

/**
 * Hinweis zum Arbeitsspeicher. Zu viel für den PC: Warnung mit Symbol (nie nur Farbe) an derselben Stelle.
 * `value` wie bei MemoryChooser (null = automatisch); `modCount` (Mods der Instanz) macht daraus eine Einordnung,
 * ohne ihn (Standard für alle Instanzen) bleibt es beim Hinweis auf den PC.
 */
export function MemoryHelp({ value, modCount }: { value: number | null; modCount?: number }) {
  const { t } = useI18n();
  const { auto, total } = useMemory();
  const gb = toGb(value ?? auto);
  if (value != null && total != null && memoryTooHigh(gb * MB_PER_GB, total))
    return (
      <span role="status">
        <Flag tone="warn" icon="warn">{t("components.memory.tooHigh", { ram: formatMemory(total) })}</Flag>
      </span>
    );
  const totalText = total != null ? t("components.memory.hasTotal", { ram: formatMemory(total) }) : "";
  const advice = memoryAdvice(gb, modCount);
  return <span className="sub">{[totalText, advice && t(`settings.memory.${advice}`, { n: modCount ?? 0 })].filter(Boolean).join(" ")}</span>;
}

/** Wählbare Startgrößen des Heaps (MB). */
const MIN_MEMORY_OPTIONS_MB = [512, 1024, 2048, 4096];
const AUTO_MIN_MEMORY = "auto";

/**
 * Minimaler Arbeitsspeicher (`-Xms`): Der Heap startet mit dieser Größe, statt erst zu wachsen. `value` null = `autoLabel`
 * (bei Instanzen „wie in den Einstellungen“, dort „Automatisch“); über dem Maximum begrenzt der Start auf das Maximum.
 */
export function MinMemoryChooser({ value, onChange, autoLabel, disabled }: {
  id?: string; value: number | null; onChange: (mb: number | null) => void; autoLabel: string; disabled?: boolean;
}) {
  const { t } = useI18n();
  return (
    <Select
      ariaLabel={t("settings.memory.minLabel")}
      disabled={disabled}
      value={value == null ? AUTO_MIN_MEMORY : String(value)}
      options={[
        { value: AUTO_MIN_MEMORY, label: autoLabel },
        ...MIN_MEMORY_OPTIONS_MB.map((mb) => ({ value: String(mb), label: formatMemory(mb) })),
      ]}
      onChange={(choice) => onChange(choice === AUTO_MIN_MEMORY ? null : Number(choice))}
    />
  );
}

/**
 * Arbeitsspeicher: „Automatisch“ oder eigener Wert am Regler.
 * `value` null = automatisch; sonst MB. `help={false}`: Der Hinweis steht woanders (`MemoryHelp`).
 */
export function MemoryChooser({ value, onChange, autoText, help = true, disabled }: {
  name: string; value: number | null; onChange: (mb: number | null) => void; autoText?: string; help?: boolean; disabled?: boolean;
}) {
  const { t } = useI18n();
  const { auto } = useMemory();
  const isAuto = value == null;
  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center justify-end gap-3.5">
        {isAuto ? (
          <span className="sub">{autoText ?? t("components.memory.currently", { ram: formatMemory(auto) })}</span>
        ) : (
          <MemorySlider mb={value} disabled={disabled} onChange={onChange} />
        )}
        <Segments
          label={t("ui.memory.label")}
          value={isAuto ? "auto" : "own"}
          onChange={(choice) => onChange(choice === "auto" ? null : toGb(auto) * MB_PER_GB)}
          items={[
            { value: "auto", label: t("components.memory.auto"), disabled },
            { value: "own", label: t("components.memory.ownValue"), disabled },
          ]}
        />
      </div>
      {help && <MemoryHelp value={value} />}
    </div>
  );
}

/** Java-Programmdatei dieses Systems mit Beispielpfad; nur unter Windows hat sie eine Endung für den Dateifilter. */
const JAVA_PROGRAM = {
  windows: { file: "javaw.exe", example: "C:\\Program Files\\Java\\jdk-21\\bin\\javaw.exe", extensions: ["exe"] },
  macos: { file: "java", example: "/Library/Java/JavaVirtualMachines/jdk-21.jdk/Contents/Home/bin/java", extensions: null },
  linux: { file: "java", example: "/usr/lib/jvm/java-21-openjdk/bin/java", extensions: null },
}[platform];

/** „Java 21.0.4 · Eclipse Adoptium“ */
const javaLabel = ({ version, vendor }: JavaInstall) => [`Java ${version}`, vendor].filter(Boolean).join(" · ");

/** Eigener Pfad zur Java-Programmdatei: getippt oder gewählt. */
function JavaPathDialog({ initial, onPick, onClose }: { initial: string; onPick: (path: string) => void; onClose: () => void }) {
  const { t } = useI18n();
  const formId = useId();
  const [draft, setDraft] = useState(initial);
  const pick = (path: string) => {
    onPick(path);
    onClose();
  };
  async function browse() {
    const { extensions } = JAVA_PROGRAM;
    const [picked] = await api.pickPaths({ filters: extensions ? [{ name: "Java", extensions }] : undefined });
    if (picked) pick(picked);
  }
  return (
    <Dialog
      open
      width={640}
      onOpenChange={(open) => !open && onClose()}
      title={t("components.java.own")}
      footer={<DialogActions form={formId} confirm={t("instanceSettings.apply")} disabled={!draft.trim()} />}
    >
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          pick(draft.trim());
        }}
      >
        <LabeledField label={t("components.java.pathTo", { file: JAVA_PROGRAM.file })}>
          {(field) => (
            <div className="flex gap-2">
              <TextField {...field} className="min-w-0 flex-1" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t("components.java.examplePath", { path: JAVA_PROGRAM.example })} />
              {api.capabilities.pickPaths && <Button onClick={() => void browse().catch(toastError)}>{t("components.java.browse")}</Button>}
            </div>
          )}
        </LabeledField>
      </form>
    </Dialog>
  );
}

/**
 * Java: ohne eigenen Pfad (`value` leer; was dann gilt, beschreibt `fallback`), eine gefundene Installation
 * oder eine eigene Java-Programmdatei.
 */
export function JavaChooser({ value, onChange, fallback, disabled }: {
  name: string; value: string; onChange: (path: string) => void; fallback: ReactNode; disabled?: boolean;
}) {
  const { t } = useI18n();
  const installs = useJavaInstalls().data ?? [];
  const [typing, setTyping] = useState(false);
  const change = (path: string) => {
    if (path !== value) onChange(path);
  };
  const found = installs.find((install) => install.path === value);
  const shown = found ? javaLabel(found) : value || fallback;
  const items: MenuEntry[] = [
    { id: "default", text: fallback, checked: !value, onSelect: () => change("") },
    ...installs.map((install) => ({
      id: install.path, text: javaLabel(install), sub: install.path, checked: install.path === value, onSelect: () => change(install.path),
    })),
    "-",
    { id: "other", text: t("instanceSettings.java.other"), icon: "folder", checked: !!value && !found, onSelect: () => setTyping(true) },
  ];
  return (
    <>
      <Menu
        items={items}
        trigger={<PickButton disabled={disabled} className="max-w-[300px]" title={value || undefined} value={<><span className="sr">Java: </span>{shown}</>} />}
      />
      {typing && <JavaPathDialog initial={value} onPick={change} onClose={() => setTyping(false)} />}
    </>
  );
}
