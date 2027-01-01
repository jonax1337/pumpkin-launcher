import { useState } from "react";
import { useLoaderVersions, useVersions } from "@/hooks/useInstances";
import { useMigration, useMigrationCheck } from "@/hooks/useMigration";
import { currentLanguage } from "@/i18n/core";
import { useI18n } from "@/i18n";
import { Button, ChoiceGroup, ChoiceRow, Dialog, DialogClose, Flag, Option, Skel, Switch } from "@/ui";
import { LOADER_LABELS, type Instance, type MigrationTarget, type VersionEntry } from "@/lib/types";
import { useBusyReason } from "../guards";
import { Consequences } from "./Consequences";
import "./layers.css";

/** Andere Minecraft-Version. Der Dialog beginnt als Liste und wächst um das, was die gewählte Version bedeutet. */
export function VersionDialog({ instance, onAddLoader, onClose }: { instance: Instance; onAddLoader: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const current = instance.minecraftVersion;
  const [picked, setPicked] = useState<string | null>(null);
  const loader = instance.loader;
  const builds = useLoaderVersions(loader, picked ?? current);
  const unavailable = picked !== null && loader !== "vanilla" && (!!builds.error || builds.data?.length === 0);
  const target: MigrationTarget | null = picked === null || unavailable ? null : { minecraftVersion: picked, loader, loaderVersion: null };
  const check = useMigrationCheck(instance.id, target);
  const busy = useBusyReason(instance.id);
  const migration = useMigration(instance);
  const blocked = check.data?.blocked ?? null;
  const disabled = !check.data || !!busy || migration.isPending;
  const run = (start: (target: MigrationTarget) => void) => {
    if (target) start(target);
    onClose();
  };
  const reason = unavailable
    ? t(builds.error ? "components.loader.unreachable" : "components.loader.notYetFor", { loader: LOADER_LABELS[loader], version: picked })
    : blocked ? t(`errors.game.migrate.${blocked}`) : busy;
  return (
    <Dialog
      open
      width={640}
      className="layer-change"
      onOpenChange={(open) => !open && onClose()}
      title={t("instanceSettings.version.title")}
      footer={
        <>
          <DialogClose>{t("common.cancel")}</DialogClose>
          {target && (
            <Button look={blocked ? "strong" : "plain"} disabled={disabled} onClick={() => run(migration.asCopy)}>
              {blocked ? t("instanceSettings.change.copyWith", { goal: target.minecraftVersion }) : t("instanceSettings.change.asCopy")}
            </Button>
          )}
          {target && !blocked && (
            <Button look="strong" disabled={disabled} onClick={() => run(migration.inPlace)}>
              {t("instanceSettings.change.switchTo", { goal: target.minecraftVersion })}
            </Button>
          )}
        </>
      }
    >
      <VersionList current={current} value={picked ?? current} onChange={(version) => setPicked(version === current ? null : version)} />
      <div aria-live="polite">
        {picked !== null && reason && <p className="layer-reason layer-line">{reason}</p>}
        {target && <Consequences check={check} instance={instance} loader={loader} replaced={t("instanceSettings.change.updated")} />}
      </div>
      {loader === "vanilla" && (
        <Option label={t("components.common.loader")} hint={t("instanceSettings.loader.forMods")}>
          <Button onClick={onAddLoader}>{t("instanceSettings.loader.addShort")}</Button>
        </Option>
      )}
    </Dialog>
  );
}

/** Rollt die jetzige Version beim Öffnen in die Mitte. */
const reveal = (row: HTMLButtonElement | null) => row?.scrollIntoView({ block: "center" });

function VersionList({ current, value, onChange }: { current: string; value: string; onChange: (version: string) => void }) {
  const { t } = useI18n();
  const versions = useVersions();
  const [previews, setPreviews] = useState(false);
  const listed = versions.data?.filter((v) => v.type === "release" || previews || v.id === current) ?? [];
  const month = new Intl.DateTimeFormat(currentLanguage(), { month: "long", year: "numeric" });
  const note = (v: VersionEntry) => (v.type === "release" ? "" : t("components.version.prerelease"));
  return (
    <>
      <div className="layer-previews">
        <span aria-hidden="true">{t("instanceSettings.version.previews")}</span>
        <Switch checked={previews} onChange={setPreviews} label={t("components.version.showPrereleases")} />
      </div>
      {versions.isPending ? (
        <Skel className="layer-versions" />
      ) : versions.error ? (
        <p className="layer-versions layer-line" role="alert">{t("components.version.unreachable")}</p>
      ) : (
        <ChoiceGroup label={t("components.newInstance.mcVersion")} className="layer-versions dense">
          {listed.map((v) => (
            <ChoiceRow key={v.id} ref={v.id === current ? reveal : undefined} data-autofocus={v.id === value ? "" : undefined} checked={v.id === value} onClick={() => onChange(v.id)}>
              <b className="layer-version">{v.id}</b>
              <span className="main sub ell">{note(v)}</span>
              {v.id === current ? <Flag>{t("instanceSettings.loader.now")}</Flag> : <span className="sub">{month.format(new Date(v.releaseTime))}</span>}
            </ChoiceRow>
          ))}
        </ChoiceGroup>
      )}
    </>
  );
}
