import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { useI18n } from "@/i18n";
import { ContextMenu, Flag, Icon, IconButton, Menu, Row, Switch } from "@/ui";
import type { Mod } from "@/lib/types";
import { ContentIcon } from "./ContentIcon";
import { focusSoon } from "./focus";
import type { ContentModel } from "./useInstanceContent";

/** Zieht die Zeile am Griff mit dem Zeiger; die anderen rücken schon beim Ziehen nach. Schreibt Stile direkt, erst das Loslassen ändert Daten. */
function startDrag(down: PointerEvent<HTMLButtonElement>, count: number, onDrop: (place: number) => void) {
  if (down.button !== 0) return;
  const grip = down.currentTarget;
  const row = grip.closest<HTMLElement>(".content-pack")!;
  const rows = [...row.parentElement!.querySelectorAll<HTMLElement>(".content-pack")].slice(0, count);
  const at = rows.indexOf(row);
  const placeOf = (e: { clientY: number }) => Math.max(0, Math.min(count - 1, at + Math.round((e.clientY - down.clientY) / row.offsetHeight)));
  grip.setPointerCapture(down.pointerId);
  row.dataset.held = "";
  grip.onpointermove = (e) => {
    const to = placeOf(e);
    row.style.transform = `translateY(${e.clientY - down.clientY}px)`;
    rows.forEach((other, i) => {
      if (other !== row) other.style.transform = i > at && i <= to ? "translateY(-100%)" : i < at && i >= to ? "translateY(100%)" : "";
    });
  };
  const end = () => {
    grip.onpointermove = grip.onpointerup = grip.onpointercancel = null;
    delete row.dataset.held;
    rows.forEach((r) => (r.style.transform = ""));
  };
  grip.onpointercancel = end;
  grip.onpointerup = (e) => {
    end();
    onDrop(placeOf(e));
  };
}

/** Ressourcenpakete, die gewählten in der Reihenfolge des Spiels: Das oberste gewinnt. Nur sie haben einen Platz und damit einen Griff. */
export function PackList({ model, say }: { model: ContentModel; say: (text: string) => void }) {
  const { t } = useI18n();
  const { packs, titleOf, iconOf, instance } = model;
  const list = useRef<HTMLDivElement>(null);
  const { active } = packs;
  const shown = [...active, ...instance.mods.filter((m) => m.kind === "resourcepack" && !active.includes(m))];
  const fixed = model.locked || active.length < 2;

  function moveTo(mod: Mod, place: number) {
    const goal = Math.max(0, Math.min(active.length - 1, place));
    if (goal === active.indexOf(mod)) return;
    packs.movePack(mod, goal);
    say(t("detail.packs.moved", { name: titleOf(mod), place: goal + 1, total: active.length }));
  }
  function moveByKey(e: KeyboardEvent, mod: Mod) {
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    moveTo(mod, active.indexOf(mod) + step);
    // Beim Umsortieren im Dokument verliert die Zeile den Fokus.
    focusSoon(() => list.current?.querySelector<HTMLElement>(`[data-mod="${CSS.escape(mod.id)}"] .content-grip`));
  }

  return (
    <div ref={list}>
      {shown.map((mod) => {
        const name = titleOf(mod);
        const on = active.includes(mod);
        const known = model.isKnown(mod);
        const menu = model.menuFor(mod);
        return (
          <ContextMenu key={mod.id} items={menu}>
            <Row className="content-row content-pack" off={known && !on} data-mod={mod.id}>
              <button
                type="button" className="content-grip" disabled={fixed || !on} aria-label={t("build.look.grip", { name })} title={t("build.look.gripTip")}
                onKeyDown={(e) => moveByKey(e, mod)} onPointerDown={(e) => startDrag(e, active.length, (place) => moveTo(mod, place))}
              >
                <Icon name="drag" />
              </button>
              <ContentIcon mod={mod} url={iconOf(mod)} />
              <div className="main">
                <b>{name}</b>
                {packs.isIncompatible(mod) ? <Flag tone="warn" icon="warn">{t("detail.packs.incompatible")}</Flag> : <small><span>{mod.version}</span></small>}
              </div>
              <Menu items={menu} trigger={<IconButton icon="more" className="more" tip={false} label={t("detail.content.moreAbout", { name })} />} />
              <Switch className={known ? undefined : "invisible"} checked={on} disabled={!model.canSwitch(mod)} label={name} onChange={(next) => void model.setOn([mod], next)} />
            </Row>
          </ContextMenu>
        );
      })}
    </div>
  );
}
