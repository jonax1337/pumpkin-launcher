import { useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { sheetWidth } from "@/app/Screen";
import { loaderLine } from "@/components/common";
import { DoneButton, useDone } from "@/components/DoneButton";
import { ErrorBox } from "@/components/ErrorBox";
import { InstanceThumb } from "@/components/InstanceThumb";
import { Thumb } from "@/components/Thumb";
import { useInstances } from "@/hooks/useInstances";
import { useClearCache } from "@/hooks/useStorage";
import { useI18n } from "@/i18n";
import { TEXT_SCALE } from "@/app/useAppearance";
import { Button, Icon, Part, Row, Skel, type IconName } from "@/ui";
import { formatSize } from "@/lib/format";
import { instanceUrl } from "@/lib/routes";
import type { StorageOverview } from "@/lib/types";
import { useStage } from "@/stage/StageProvider";
import { useCurrentInstance } from "@/store/current";
import { landscapeFor } from "@/store/look";
import { useSettings } from "@/store/settings";
import { placed } from "./roomStage";
import { edgeLimit, modelEdges } from "./settingsModel";
import { useInstanceUsage, type InstanceUsage } from "./useInstanceUsage";

const BYTES_PER_MB = 1024 * 1024;
/** So viele Zeilen zeigt die Liste, bevor man den Rest verlangt. */
const FIRST_ROWS = 8;
/** Rand des Inhalts samt Platz der Bildlaufleiste (ui.css: `.scroll`). */
const SHEET_PADDING = 64;

/** Meldet eine Instanz, auf die man zeigt oder die den Fokus hat: Ihr Modell steht dann im Raum. */
type Show = (id: string) => void;

const onResize = (notify: () => void) => {
  addEventListener("resize", notify);
  return () => removeEventListener("resize", notify);
};

/** Wie viel Platz die Modelle haben: die Breite des Inhalts im Bogen und die Textgröße, mit der die Namen wachsen. */
function useModelSpace() {
  const width = useSyncExternalStore(onResize, () => sheetWidth(innerWidth) - SHEET_PADDING);
  const textScale = TEXT_SCALE[useSettings((s) => s.textSize)];
  return { width, textScale };
}

/** Höhe und Kante der Modelle als CSS-Variablen. */
const sized = (name: "--high" | "--edge", px: number) => ({ [name]: `${Math.round(px)}px` }) as CSSProperties;

/** Das Modell zum Speicher: die gezeigte Instanz, sonst die größte; während der Messung die gewählte, damit keines verschwindet. */
export function StorageStage({ shownId, nav }: { shownId: string | null; nav: () => HTMLElement | null }) {
  const { usage } = useInstanceUsage();
  const current = useCurrentInstance();
  const shown = (usage.find(({ instance }) => instance.id === shownId) ?? usage[0])?.instance ?? current;
  useStage(shown ? placed({ model: landscapeFor(shown) }, nav) : null);
  return null;
}

/** Die Instanzen nebeneinander als Modelle, deren Rauminhalt ihrem Platz entspricht. */
function Volumes({ usage, edges, high, onShow }: { usage: InstanceUsage; edges: number[]; high: number; onShow: Show }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <div className="settings-volumes" style={sized("--high", high)}>
      {usage.map(({ instance, bytes }, index) => (
        <button
          key={instance.id}
          type="button"
          title={t("settings.storage.openInstance", { name: instance.name })}
          style={sized("--edge", edges[index])}
          onPointerEnter={() => onShow(instance.id)}
          onFocus={() => onShow(instance.id)}
          onClick={() => navigate(instanceUrl(instance.id))}
        >
          <i>
            <Thumb landscape={landscapeFor(instance)} />
          </i>
          <b>{instance.name}</b>
          <small>{formatSize(bytes)}</small>
        </button>
      ))}
    </div>
  );
}

const Bar = ({ bytes, most }: { bytes: number; most: number }) => (
  <span className="progress">
    <i style={{ width: `${Math.max(1, (bytes / most) * 100)}%` }} />
  </span>
);

/** Ab zu vielen Instanzen für Modelle: Zeilen mit Balken. */
function UsageList({ usage, most, onShow }: { usage: InstanceUsage; most: number; onShow: Show }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [all, setAll] = useState(false);
  const shown = all ? usage : usage.slice(0, FIRST_ROWS);
  return (
    <>
      {shown.map(({ instance, bytes }) => (
        <button
          key={instance.id}
          type="button"
          className="row settings-usage"
          title={`${t("settings.storage.openInstance", { name: instance.name })}, ${loaderLine(instance)}`}
          onPointerEnter={() => onShow(instance.id)}
          onFocus={() => onShow(instance.id)}
          onClick={() => navigate(instanceUrl(instance.id))}
        >
          <InstanceThumb instance={instance} />
          <span className="main">
            <b>{instance.name}</b>
            <Bar bytes={bytes} most={most} />
          </span>
          <span className="settings-size">{formatSize(bytes)}</span>
        </button>
      ))}
      {usage.length > shown.length && (
        <div className="settings-after">
          <Button onClick={() => setAll(true)}>{t("settings.storage.showAll", { n: usage.length })}</Button>
        </div>
      )}
    </>
  );
}

/** Ein Posten der gemeinsamen Dateien; `most` zeigt ihn mit Balken neben den Instanzen, ohne `bytes` wird noch gemessen. */
function SharedRow({ icon, name, note, bytes, most }: { icon: IconName; name: string; note?: string; bytes?: number; most?: number }) {
  return (
    <Row className="settings-usage">
      <span className="settings-usage-icon">
        <Icon name={icon} size={24} />
      </span>
      <div className="main">
        <b>{name}</b>
        {note && <small>{note}</small>}
        {most !== undefined && <Bar bytes={bytes ?? 0} most={most} />}
      </div>
      <span className="settings-size">{bytes === undefined ? <Skel className="h-4" /> : formatSize(bytes)}</span>
    </Row>
  );
}

function Breakdown({ overview, usage, onShow }: { overview: StorageOverview; usage: InstanceUsage; onShow: Show }) {
  const { t } = useI18n();
  const [freed, confirm] = useDone();
  const clear = useClearCache(confirm);
  const { width, textScale } = useModelSpace();
  const edges = modelEdges(usage.map(({ bytes }) => bytes), width, textScale);
  const total = overview.instances.reduce((sum, { bytes }) => sum + bytes, overview.modCacheBytes + overview.sharedBytes);
  const freeMb = overview.instancesFreeMb ?? overview.freeMb;
  // Balken der Liste und der gemeinsamen Dateien teilen sich den Maßstab.
  const most = Math.max(usage[0]?.bytes ?? 0, overview.sharedBytes, overview.modCacheBytes, 1);
  const sharedMost = edges ? undefined : most;
  return (
    <>
      <p className="settings-total">
        <b>{formatSize(total)}</b>
        <span>
          {freeMb == null ? t("settings.storage.usedOnly") : t("settings.storage.used", { free: formatSize(freeMb * BYTES_PER_MB) })}
        </span>
      </p>
      {edges ? (
        <Volumes usage={usage} edges={edges} high={edgeLimit(usage.length, width, textScale)!} onShow={onShow} />
      ) : (
        <UsageList usage={usage} most={most} onShow={onShow} />
      )}
      <Shared
        sharedBytes={overview.sharedBytes}
        cacheBytes={overview.modCacheBytes}
        most={sharedMost}
        action={
          // Nach dem Löschen bleibt der Knopf noch stehen: Er sagt, wie viel frei wurde.
          (freed || overview.unusedCacheBytes > 0) && (
            <DoneButton done={!!freed} doneLabel={freed} disabled={clear.isPending} onClick={() => !freed && clear.mutate()}>
              {t("settings.storage.deleteUnused", { size: formatSize(overview.unusedCacheBytes) })}
            </DoneButton>
          )
        }
      />
    </>
  );
}

/** Die gemeinsamen Dateien unter den Instanzen, gemessen oder noch nicht. */
function Shared({ sharedBytes, cacheBytes, most, action }: { sharedBytes?: number; cacheBytes?: number; most?: number; action?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="settings-shared">
      <Part title={t("settings.storage.sharedTitle")} end={action} />
      <SharedRow icon="cube" name={t("settings.storage.game")} bytes={sharedBytes} most={most} />
      <SharedRow icon="package" name={t("settings.storage.cachedMods")} note={t("settings.storage.cachedNote")} bytes={cacheBytes} most={most} />
    </div>
  );
}

/** Während der Messung: dieselben Höhen wie mit Ergebnis, damit darunter nichts springt. Die Anzahl der Instanzen steht schon fest. */
function Measuring() {
  const { t } = useI18n();
  const count = useInstances().data?.length ?? 0;
  const { width, textScale } = useModelSpace();
  const high = edgeLimit(count, width, textScale);
  return (
    <div aria-busy="true">
      <p className="settings-total">
        {/* Platzhalter mit Schrift: So stimmen Höhe und Grundlinie mit der gemessenen Zahl überein. */}
        <b aria-hidden="true" className="skel text-transparent select-none">00 GB</b>
        <span role="status">{t("settings.storage.measuring")}</span>
      </p>
      {high ? (
        <div className="settings-volumes" style={sized("--high", high)}>
          {Array.from({ length: count }, (_, index) => (
            <span key={index} style={sized("--edge", high * 0.75)}>
              <i><Skel className="h-(--edge) w-full" /></i>
              <b>{"\u00a0"}</b>
              <small>{"\u00a0"}</small>
            </span>
          ))}
        </div>
      ) : (
        Array.from({ length: Math.min(count, FIRST_ROWS) }, (_, index) => (
          <Row key={index} className="settings-usage"><Skel className="h-9 flex-1" /></Row>
        ))
      )}
      {!high && count > FIRST_ROWS && <div className="settings-after"><Skel className="h-10 w-56" /></div>}
      <Shared most={high ? undefined : 1} />
    </div>
  );
}

/** Wo der Platz bleibt; die Messung läuft bei jedem Öffnen neu. */
export function StorageArea({ onShow }: { onShow: Show }) {
  const { t } = useI18n();
  const { overview, usage } = useInstanceUsage();
  if (overview.isPending) return <Measuring />;
  if (overview.isError) {
    return <ErrorBox title={t("settings.storage.loadFailed")} error={overview.error} onRetry={() => void overview.refetch()} />;
  }
  return <Breakdown overview={overview.data} usage={usage} onShow={onShow} />;
}
