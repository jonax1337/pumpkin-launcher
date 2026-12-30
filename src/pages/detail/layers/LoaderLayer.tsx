import { useState } from "react";
import { useLocation, useSearchParams } from "react-router";
import { useLoaderVersions } from "@/hooks/useInstances";
import { useMigration, useMigrationCheck } from "@/hooks/useMigration";
import { useI18n } from "@/i18n";
import { Button, Dialog, DialogClose, Menu, Option, PickButton, SheetFoot, SheetScroll } from "@/ui";
import { ALL_LOADERS, LOADER_LABELS, type Instance, type MigrationTarget, type ModLoader } from "@/lib/types";
import { useBusyReason } from "../guards";
import { Consequences } from "./Consequences";
import { LoaderList } from "./LoaderList";
import { LOADER_CHOICES, newestBuild, useGoalName, useLoaderBuilds, useLoaderProblem } from "./loaders";
import "./layers.css";

/** Die Wahl steht in der Adresse, bis sie bestätigt ist; die des jetzigen Stands nimmt sie wieder heraus. */
function useLoaderGoal(instance: Instance) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const loader = ALL_LOADERS.find((l) => l === params.get("to")) ?? instance.loader;
  const loaderVersion = loader === "vanilla" ? null : (params.get("build") ?? (loader === instance.loader ? instance.loaderVersion : null));
  const choose = (next: { to?: ModLoader; build?: string }) => {
    const rest = new URLSearchParams(params);
    for (const [key, value] of Object.entries({ to: next.to, build: next.build })) {
      if (value) rest.set(key, value);
      else rest.delete(key);
    }
    setParams(rest, { replace: true, state });
  };
  const target: MigrationTarget = { minecraftVersion: instance.minecraftVersion, loader, loaderVersion };
  return { target, choose };
}

/** Schicht Loader: womit die Mods laufen, und was ein Wechsel mit ihnen macht. */
export function LoaderLayer({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const version = instance.minecraftVersion;
  const builds = useLoaderBuilds(version);
  const problem = useLoaderProblem(builds, version);
  const { target, choose } = useLoaderGoal(instance);
  const moved = target.loader !== instance.loader;
  const changed = moved || target.loaderVersion !== (instance.loader === "vanilla" ? null : instance.loaderVersion);
  const check = useMigrationCheck(instance.id, changed ? target : null);
  return (
    <>
      <SheetScroll className="layer-scroll">
        <LoaderList
          choices={LOADER_CHOICES}
          value={target.loader}
          problem={problem}
          mark={(loader) => (loader === instance.loader ? t("instanceSettings.loader.now") : null)}
          onChange={(loader) => choose({ to: loader === instance.loader ? undefined : loader })}
        />
        {target.loader !== "vanilla" && <BuildOption instance={instance} loader={target.loader} chosen={target.loaderVersion} onChange={(build) => choose({ to: moved ? target.loader : undefined, build })} />}
        {moved && <Consequences check={check} instance={instance} loader={target.loader} replaced={t("instanceSettings.change.replaced")} />}
      </SheetScroll>
      {changed && <ChangeFoot instance={instance} target={target} check={check} />}
    </>
  );
}

/** Die Version des gewählten Loaders; die installierte bleibt wählbar, auch wenn es sie nicht mehr gibt. */
function BuildOption({ instance, loader, chosen, onChange }: {
  instance: Instance; loader: ModLoader; chosen: string | null; onChange: (build: string | undefined) => void;
}) {
  const { t } = useI18n();
  const versions = useLoaderVersions(loader, instance.minecraftVersion).data ?? [];
  const newest = newestBuild(versions);
  const installed = loader === instance.loader ? instance.loaderVersion : null;
  const shown = chosen ?? newest;
  const text = (build: string) => (build === newest ? t("instanceSettings.loader.newest", { version: build }) : build);
  const listed = versions.map((v) => ({ version: v.version, stable: v.stable }));
  if (installed && !listed.some((v) => v.version === installed)) listed.push({ version: installed, stable: true });
  return (
    <Option label={t("components.newInstance.loaderVersion")}>
      <Menu
        items={listed.map(({ version, stable }) => ({
          id: version,
          text: text(version) + (stable ? "" : t("components.version.prereleaseSuffix")),
          checked: version === shown,
          onSelect: () => onChange(version === (installed ?? (loader === instance.loader ? newest : null)) ? undefined : version),
        }))}
        trigger={<PickButton disabled={!listed.length} value={<><span className="sr">{t("components.newInstance.loaderVersion")}: </span>{shown ? text(shown) : "–"}</>} />}
      />
    </Option>
  );
}

/** „Als Kopie“ oder die Instanz selbst wechseln; wo nur die Kopie geht, steht der Grund davor. */
function ChangeFoot({ instance, target, check }: { instance: Instance; target: MigrationTarget; check: ReturnType<typeof useMigrationCheck> }) {
  const { t } = useI18n();
  const goal = useGoalName()(instance, target);
  const busy = useBusyReason(instance.id);
  const migration = useMigration(instance);
  const [, setParams] = useSearchParams();
  const { state } = useLocation();
  const blocked = check.data?.blocked ?? null;
  const disabled = !check.data || !!busy || migration.isPending;
  const run = (start: (target: MigrationTarget) => void) => {
    start(target);
    setParams({ layer: "loader" }, { replace: true, state });
  };
  return (
    <SheetFoot>
      <p className="layer-reason">{blocked ? t(`errors.game.migrate.${blocked}`) : busy}</p>
      <Button look={blocked ? "strong" : "plain"} disabled={disabled} onClick={() => run(migration.asCopy)}>
        {blocked ? t("instanceSettings.change.copyWith", { goal }) : t("instanceSettings.change.asCopy")}
      </Button>
      {!blocked && <Button look="strong" disabled={disabled} onClick={() => run(migration.inPlace)}>{t("instanceSettings.change.switchTo", { goal })}</Button>}
    </SheetFoot>
  );
}

/** Ohne Loader gibt es keine Schicht Loader: Der erste wird hier gewählt. */
export function AddLoaderDialog({ instance, onClose }: { instance: Instance; onClose: () => void }) {
  const { t } = useI18n();
  const version = instance.minecraftVersion;
  const builds = useLoaderBuilds(version);
  const problem = useLoaderProblem(builds, version);
  const choices = LOADER_CHOICES.filter((loader) => loader !== "vanilla");
  const [picked, setPicked] = useState<ModLoader>("fabric");
  // Geht die Wahl für diese Version nicht, gilt der erste Loader, der geht.
  const loader = problem(picked) ? (choices.find((l) => !problem(l)) ?? picked) : picked;
  const target: MigrationTarget = { minecraftVersion: version, loader, loaderVersion: null };
  const check = useMigrationCheck(instance.id, problem(loader) ? null : target);
  const busy = useBusyReason(instance.id);
  const migration = useMigration(instance);
  const blocked = check.data?.blocked ?? null;
  const disabled = !check.data || !!busy || migration.isPending;
  const confirm = () => {
    (blocked ? migration.asCopy : migration.inPlace)(target);
    onClose();
  };
  const goal = LOADER_LABELS[loader];
  return (
    <Dialog
      open
      width={620}
      onOpenChange={(open) => !open && onClose()}
      title={t("instanceSettings.loader.add")}
      footer={
        <>
          <DialogClose>{t("common.cancel")}</DialogClose>
          <Button look="strong" disabled={disabled} onClick={confirm}>
            {blocked ? t("instanceSettings.change.copyWith", { goal }) : t("instanceSettings.loader.addNamed", { loader: goal })}
          </Button>
        </>
      }
    >
      <LoaderList choices={choices} value={loader} onChange={setPicked} problem={problem} mark={(l) => (l === "fabric" ? t("instanceSettings.loader.recommended") : null)} />
      {(blocked || busy) && <p className="layer-line">{blocked ? t(`errors.game.migrate.${blocked}`) : busy}</p>}
      {check.error && <p className="layer-line" role="alert">{t("detail.migrate.checkError")}: {check.error.message}</p>}
    </Dialog>
  );
}
