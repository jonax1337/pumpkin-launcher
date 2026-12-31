import type { ReactNode } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { DropdownMenu as DM } from "radix-ui";
import { useNavigate } from "react-router";
import { Thumb } from "@/components/Thumb";
import { loaderLine } from "@/components/common";
import { useInstances } from "@/hooks/useInstances";
import { worldsQuery } from "@/hooks/useWorlds";
import { useI18n } from "@/i18n";
import { Column, Icon, Menu, type MenuEntry } from "@/ui";
import { catalogTotalQuery } from "@/lib/catalogSearch";
import { ALL_SOURCES, defaultSort, type CatalogType } from "@/lib/content-types";
import { formatCount } from "@/lib/format";
import { instanceUrl, newInstanceUrl } from "@/lib/routes";
import type { Instance, World } from "@/lib/types";
import { cn } from "@/lib/utils";
import { landscapeFor } from "@/store/look";
import { CATALOG_TYPES, type CatalogAddress } from "./address";
import { TYPE_ICONS, typeLabel } from "./labels";
import { searchFilters, type SearchScope } from "./search";
import { latestWorld, useCatalog, type Target } from "./targets";

/** Längere Namen passen mit dem Pfeil nicht in zwei Zeilen der Spalte. */
const LONG_NAME = 28;

/** Ein Klick auf den Namen sucht nur für diese Instanz, das Kästchen nimmt sie dazu; dabei bleibt das Menü offen. */
function AimMenu({ open, onOpenChange, trigger }: { open: boolean; onOpenChange: (open: boolean) => void; trigger: ReactNode }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { data: instances = [] } = useInstances();
  const { targets, change } = useCatalog();
  const chosen = targets.map(({ instance }) => instance.id);
  const aim = (aims: string[]) => change({ aims, world: null });
  return (
    <Menu open={open} onOpenChange={onOpenChange} trigger={trigger} align="start" className="aim-menu">
      <div className="aim-list" role="group" aria-label={t("discover.aim.menu")}>
        {instances.map((instance) => {
          const { id, name } = instance, checked = chosen.includes(id);
          return (
            <div key={id}>
              <DM.CheckboxItem
                className="menu-item tick" checked={checked} aria-label={t("discover.aim.alsoFor", { name })} textValue=""
                onSelect={(e) => e.preventDefault()}
                onCheckedChange={(next) => aim(next ? [...chosen, id] : chosen.filter((other) => other !== id))}
              >
                <span className="check"><Icon name="check" size={16} /></span>
              </DM.CheckboxItem>
              <DM.Item className="menu-item" onSelect={() => aim([id])}>
                <Thumb landscape={landscapeFor(instance)} />
                <span className="ell">{name}</span>
                <span className="end">{loaderLine(instance)}</span>
              </DM.Item>
            </div>
          );
        })}
      </div>
      {instances.length > 0 && <DM.Separator className="menu-line" />}
      <DM.Item className="menu-item" onSelect={() => navigate(newInstanceUrl())}><Icon name="plus" size={18} />{t("discover.aim.new")}</DM.Item>
      <DM.Item className="menu-item" onSelect={() => aim([])}><Icon name="discover" size={18} />{t("discover.aim.none")}</DM.Item>
    </Menu>
  );
}

/** Datenpakete gehören in eine Welt; welche, steht unter dem Namen der Instanz. */
function WorldChoice({ target, world }: { target: Target; world: World }) {
  const { t } = useI18n();
  const { change } = useCatalog();
  const { data: worlds = [] } = useQuery(worldsQuery(target.instance.id));
  const latest = latestWorld(worlds);
  const items = worlds.map((one): MenuEntry => ({
    id: one.id, text: one.name, icon: "world", checked: one.id === world.id,
    onSelect: () => change({ aims: [target.instance.id], world: one.id === latest?.id ? null : one.id }),
  }));
  return (
    <Menu align="start" items={items} trigger={
      <button type="button" className="aim-world" aria-label={t("discover.aim.world", { name: world.name })}>
        <Icon name="world" size={18} /><span>{world.name}</span><Icon name="down" size={18} />
      </button>
    } />
  );
}

/** Das Modpack, das gerade entsteht (`name`) oder eben angelegt wurde (`instance`), dann mit dem Weg zu ihm. */
function Made({ name, instance }: { name: string; instance?: Instance }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <div className="aim">
      <small>{t(instance ? "discover.aim.made" : "discover.aim.making")}</small>
      <b className="aim-name long" title={name}><span>{name}</span></b>
      {/* Solange es entsteht, hält der Knopf unsichtbar seinen Platz: Die Arten darunter rücken nur einmal. */}
      <button type="button" className="aim-world aim-open" data-waiting={!instance || undefined} onClick={() => instance && void navigate(instanceUrl(instance.id))}>
        <Icon name="right" size={18} /><span>{t("common.open")}</span>
      </button>
    </div>
  );
}

/** Für wen: die Instanzen, eine neue (Modpacks) oder niemand Bestimmtes. */
function Aim({ made, making, menuOpen, onMenuOpen }: { made?: Instance; making?: string; menuOpen: boolean; onMenuOpen: (open: boolean) => void }) {
  const { t } = useI18n();
  const { type, targets } = useCatalog();
  if (made) return <Made name={made.name} instance={made} />;
  if (type === "modpack" && making) return <Made name={making} />;
  if (type === "modpack") return <div className="aim"><small>{t("discover.aim.for")}</small><b className="aim-name">{t("discover.aim.new")}</b></div>;
  const [first, second] = targets;
  const name = first?.instance.name ?? t("discover.aim.none");
  return (
    <div className="aim">
      <small>{first ? t("discover.aim.for") : "\u00a0"}</small>
      <AimMenu open={menuOpen} onOpenChange={onMenuOpen} trigger={
        <button type="button" className={cn("aim-name", name.length > LONG_NAME && "long")} title={name}><span>{name}</span> <Icon name="down" /></button>
      } />
      {second && <p>{targets.length === 2 ? t("discover.aim.and", { name: second.instance.name }) : t("discover.aim.andMore", { n: targets.length - 1 })}</p>}
      {type === "datapack" && !second && first?.world && <WorldChoice target={first} world={first.world} />}
    </div>
  );
}

/** Treffer der Suche in dieser Art, damit niemand jede Art durchprobieren muss. Bei mehreren Zielen zählt das mit den meisten. */
function HitCount({ scope }: { scope: SearchScope }) {
  const filters = searchFilters(scope);
  const totals = useQueries({
    queries: filters.map((filter) => catalogTotalQuery(scope.source, { query: scope.query, type: scope.type, category: null, index: defaultSort(scope.query), ...filter })),
  });
  if (totals.some(({ isPending }) => isPending)) return null;
  return <span className="count">{formatCount(Math.max(0, ...totals.map(({ data }) => data ?? 0)))}</span>;
}

/** Schmale Spalte: über dem Namen steht das Modell der Bühne, darunter die Arten. */
export function AimColumn({ back, address, made, making, menuOpen, onMenuOpen }: {
  back?: ReactNode; address: CatalogAddress; made?: Instance; making?: string; menuOpen: boolean; onMenuOpen: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const { type, targets, openType } = useCatalog();
  const scopeOf = (other: CatalogType): SearchScope => ({
    // Der Quellenfilter gilt nur der offenen Art, Loader nur Mods und Modpacks.
    source: other === type ? address.source : ALL_SOURCES, type: other, query: address.query, targets: other === "modpack" ? [] : targets,
    version: address.version, loader: address.loader,
  });
  return (
    <Column className={back ? "has-back" : undefined}>
      {back}
      <Aim made={made} making={making} menuOpen={menuOpen} onMenuOpen={onMenuOpen} />
      <nav aria-label={t("discover.kinds")}>
        {CATALOG_TYPES.map((other) => (
          <button key={other} type="button" aria-current={other === type ? "page" : undefined} onClick={() => openType(other)}>
            <Icon name={TYPE_ICONS[other]} />{typeLabel(other)}
            {address.query && !(other === type && address.category) && <HitCount scope={scopeOf(other)} />}
          </button>
        ))}
      </nav>
    </Column>
  );
}
