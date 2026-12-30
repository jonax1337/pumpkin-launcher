import { useState, useSyncExternalStore, type CSSProperties } from "react";
import { useNavigate } from "react-router";
import { sheetWidth } from "@/app/Screen";
import { loaderLine } from "@/components/common";
import { ErrorBox } from "@/components/ErrorBox";
import { Thumb } from "@/components/Thumb";
import { useClearCache } from "@/hooks/useStorage";
import { useI18n } from "@/i18n";
import { Button, Icon, Part, Row, Skel, type IconName } from "@/ui";
import { formatSize } from "@/lib/format";
import { instanceUrl } from "@/lib/routes";
import type { StorageOverview } from "@/lib/types";
import { useStage } from "@/stage/StageProvider";
import { landscapeFor } from "@/store/look";
import { placed } from "./roomStage";
import { modelEdges } from "./settingsModel";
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

/** Breite des Inhalts im Bogen. */
const useContentWidth = () => useSyncExternalStore(onResize, () => sheetWidth(innerWidth) - SHEET_PADDING);

/** Das Modell zum Speicher: die gezeigte Instanz, sonst die größte. */
export function StorageStage({ shownId, nav }: { shownId: string | null; nav: () => HTMLElement | null }) {
  const { usage } = useInstanceUsage();
  const shown = usage.find(({ instance }) => instance.id === shownId) ?? usage[0];
  useStage(shown ? placed({ model: landscapeFor(shown.instance) }, nav) : null);
  return null;
}

/** Die Instanzen nebeneinander als Modelle, deren Rauminhalt ihrem Platz entspricht. */
function Volumes({ usage, edges, onShow }: { usage: InstanceUsage; edges: number[]; onShow: Show }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <div className="settings-volumes" style={{ "--high": `${Math.round(edges[0])}px` } as CSSProperties}>
      {usage.map(({ instance, bytes }, index) => (
        <button
          key={instance.id}
          type="button"
          title={t("settings.storage.openInstance", { name: instance.name })}
          style={{ "--edge": `${Math.round(edges[index])}px` } as CSSProperties}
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
          title={`${t("settings.storage.openInstance", { name: instance.name })} · ${loaderLine(instance)}`}
          onPointerEnter={() => onShow(instance.id)}
          onFocus={() => onShow(instance.id)}
          onClick={() => navigate(instanceUrl(instance.id))}
        >
          <Thumb landscape={landscapeFor(instance)} />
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

/** Ein Posten der gemeinsamen Dateien; `most` zeigt ihn mit Balken neben den Instanzen. */
function SharedRow({ icon, name, note, bytes, most }: { icon: IconName; name: string; note?: string; bytes: number; most?: number }) {
  return (
    <Row className="settings-usage">
      <span className="settings-usage-icon">
        <Icon name={icon} size={24} />
      </span>
      <div className="main">
        <b>{name}</b>
        {note && <small>{note}</small>}
        {most !== undefined && <Bar bytes={bytes} most={most} />}
      </div>
      <span className="settings-size">{formatSize(bytes)}</span>
    </Row>
  );
}

function Breakdown({ overview, usage, onShow }: { overview: StorageOverview; usage: InstanceUsage; onShow: Show }) {
  const { t } = useI18n();
  const clear = useClearCache();
  const edges = modelEdges(usage.map(({ bytes }) => bytes), useContentWidth());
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
      {edges ? <Volumes usage={usage} edges={edges} onShow={onShow} /> : <UsageList usage={usage} most={most} onShow={onShow} />}
      <Part
        title={t("settings.storage.sharedTitle")}
        end={
          overview.unusedCacheBytes > 0 && (
            <Button disabled={clear.isPending} onClick={() => clear.mutate()}>
              {t("settings.storage.deleteUnused", { size: formatSize(overview.unusedCacheBytes) })}
            </Button>
          )
        }
      />
      <SharedRow icon="cube" name={t("settings.storage.game")} bytes={overview.sharedBytes} most={sharedMost} />
      <SharedRow icon="package" name={t("settings.storage.cachedMods")} note={t("settings.storage.cachedNote")} bytes={overview.modCacheBytes} most={sharedMost} />
    </>
  );
}

/** Wo der Platz bleibt; die Messung läuft bei jedem Öffnen neu. */
export function StorageArea({ onShow }: { onShow: Show }) {
  const { t } = useI18n();
  const { overview, usage } = useInstanceUsage();
  if (overview.isPending) {
    return (
      <div className="settings-loading">
        <Skel className="h-10 w-48" />
        <Skel className="h-40" />
        <Skel className="h-14" />
      </div>
    );
  }
  if (overview.isError) {
    return <ErrorBox title={t("settings.storage.loadFailed")} error={overview.error} onRetry={() => void overview.refetch()} />;
  }
  return <Breakdown overview={overview.data} usage={usage} onShow={onShow} />;
}
