import { memo, useEffect } from "react";
import { useI18n } from "@/i18n";
import { ContextMenu, Flag, Icon, IconButton, Menu, Progress, Row, Switch, Tip } from "@/ui";
import { isMoving } from "@/lib/dom";
import { formatSize } from "@/lib/format";
import type { Layer } from "@/stage/landscapes";
import { ContentIcon } from "./ContentIcon";
import { blockOf } from "./contentLayers";
import type { ContentEntry, Warn } from "./types";
import type { ContentModel } from "./useInstanceContent";

type RowProps = {
  model: ContentModel;
  entry: ContentEntry;
  picked: boolean;
  onPick: (id: string, on: boolean) => void;
  /** Zeigt die Dateigröße, wenn die Liste nach ihr sortiert ist. */
  showSize: boolean;
  /** Die Schicht der Zeile unter Zeiger oder Fokus, damit das Modell sie zeigen kann; `null`, wenn beides weg ist. */
  onPoint: (block: Layer | null) => void;
};

/**
 * Alles, was eine Zeile vom Modell liest, als Liste einfacher Werte. Ändert sich keiner, rendert sie nicht neu: bei Hunderten
 * Inhalten kostet ein Tastendruck in der Suche oder ein Haken so nur die betroffenen Zeilen. Liest eine Zeile etwas Neues,
 * gehört es hierher. Handlungen fehlen mit Absicht, sie haben eine feste Identität (`useInstanceContent`).
 */
function signature({ model, entry: { mod, owners }, picked, showSize }: RowProps): unknown[] {
  const updating = model.isUpdating(mod);
  return [
    mod, owners.join("\n"), picked, showSize && model.sizeOf(mod), model.titleOf(mod), model.iconOf(mod), model.descriptionOf(mod),
    model.isKnown(mod), model.isOn(mod), model.canSwitch(mod), model.locked, model.jobRunning, model.updateFor.get(mod.id), updating, updating && model.updatePercent,
    model.packs.isIncompatible(mod), ...model.warnsOf(mod).map((w) => `${w.text}|${w.detail}|${w.actionLabel}`),
  ];
}

function sameRow(before: RowProps, after: RowProps) {
  const [a, b] = [signature(before), signature(after)];
  return a.length === b.length && a.every((value, i) => Object.is(value, b[i]));
}

/** Leise Angaben hinter der Version: wessen Abhängigkeit, festgehalten, woher. */
function useNotes({ model, entry: { mod, owners }, showSize }: RowProps) {
  const { t } = useI18n();
  const size = model.sizeOf(mod);
  return [
    mod.version,
    owners.length > 0 && t("build.row.for", { names: owners.join(", ") }),
    mod.pinned && t("build.row.pinned"),
    model.instance.modpack && !mod.packManaged && !owners.length && mod.source.type !== "local" && t("build.row.own"),
    mod.source.type === "local" && t("build.row.file"),
    showSize && size !== undefined && formatSize(size),
  ].filter((note): note is string => !!note);
}

/** Was ein Hinweis genauer sagt. */
const detailOf = (warn: Warn) => warn.detail ?? warn.text;

/** Der erste Hinweis, weitere als Zahl; genauer im Tooltip und beim Menüknopf. */
function WarnText({ warns }: { warns: Warn[] }) {
  const { t } = useI18n();
  return (
    <Tip label={warns.map((warn, i) => <p key={i}>{detailOf(warn)}</p>)}>
      <span className="content-warn">
        <Flag tone="warn" icon="warn"><span className="ell">{warns[0].text}</span>{warns.length > 1 && t("build.row.moreWarnings", { n: warns.length - 1 })}</Flag>
      </span>
    </Tip>
  );
}

/** Der Knopf nimmt sich selbst weg (Fortschritt, Hinweis behoben): Sein Fokus bleibt in der Zeile, beim Menüknopf daneben. */
function keepFocusInRow(button: HTMLButtonElement | null) {
  if (!button) return;
  return () => {
    if (document.activeElement === button) button.closest(".content-row")?.querySelector<HTMLElement>(".more")?.focus({ preventScroll: true });
  };
}

function UpdateButton({ model, entry: { mod } }: RowProps) {
  const { t } = useI18n();
  if (model.isUpdating(mod)) return <Progress value={model.updatePercent} label={t("detail.content.updating")} />;
  const update = model.updateFor.get(mod.id);
  if (!update) return null;
  return (
    <button
      ref={keepFocusInRow} type="button" className="up" disabled={model.locked || model.jobRunning}
      title={mod.packManaged ? `${update.versionNumber}\n${t("detail.content.packManagedTip")}` : update.versionNumber}
      aria-label={t("detail.content.updateTo", { name: model.titleOf(mod), version: update.versionNumber })} onClick={() => model.runUpdates([mod.id])}
    >
      <Icon name="update" size={16} /><span className="ell">{update.versionNumber}</span>
    </button>
  );
}

/** Ein Inhalt: Bild (wählt ihn aus), Name, Version oder Hinweis, Menü, was zu tun ist, Schalter. */
export const ContentRow = memo(function ContentRow(props: RowProps) {
  const { t } = useI18n();
  const { model, entry: { mod }, picked, onPick, onPoint } = props;
  const known = model.isKnown(mod);
  const block = blockOf(mod.kind);
  const name = model.titleOf(mod);
  const notes = useNotes(props);
  const incompatible = model.packs.isIncompatible(mod);
  const warns = model.warnsOf(mod);
  const description = model.descriptionOf(mod);
  const about = [...warns.map(detailOf), description].filter((text) => !!text).join(" ");
  const menu = model.menuFor(mod);
  // Eine entfernte Zeile meldet kein Verlassen mehr: Ohne das bliebe ihre Schicht am Modell hervorgehoben.
  useEffect(() => () => onPoint(null), [onPoint]);
  return (
    <ContextMenu items={menu}>
      <Row
        className="content-row" off={known && !model.isOn(mod)} data-mod={mod.id}
        onPointerMove={(e) => isMoving(e) && onPoint(block)}
        onPointerLeave={() => onPoint(null)}
        // Nach Mausklicks setzt die App den Fokus selbst zurück; das Modell zeigt dann nicht auf die Zeile.
        onFocus={() => document.documentElement.dataset.input !== "pointer" && onPoint(block)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onPoint(null)}
      >
        <button type="button" className="ico content-pick" role="checkbox" aria-checked={picked} aria-label={t("detail.content.selectItem", { name })} onClick={() => onPick(mod.id, !picked)}>
          <ContentIcon mod={mod} url={model.iconOf(mod)} className="content-img" />
          <span className="check"><Icon name="check" size={16} /></span>
        </button>
        <div className="main">
          <b title={description ? `${name}\n${description}` : name}>{name}</b>
          {warns.length ? <WarnText warns={warns} /> : incompatible ? <Flag tone="warn" icon="warn">{t("detail.packs.incompatible")}</Flag> : <small>{notes.map((note) => <span key={note}>{note}</span>)}</small>}
        </div>
        <Menu items={menu} trigger={<IconButton icon="more" className="more" tip={false} label={t("detail.content.moreAbout", { name })} aria-description={about} />} />
        {warns[0] && <button ref={keepFocusInRow} type="button" className="up" disabled={model.locked} aria-label={`${warns[0].actionLabel}: ${name}, ${warns[0].text}`} onClick={warns[0].fix}>{warns[0].actionLabel}</button>}
        <UpdateButton {...props} />
        <Switch className={known ? undefined : "invisible"} checked={model.isOn(mod)} disabled={!model.canSwitch(mod)} label={name} onChange={(on) => void model.setOn([mod], on)} />
      </Row>
    </ContextMenu>
  );
}, sameRow);
