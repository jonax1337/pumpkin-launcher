import type { CSSProperties, ReactNode } from "react";
import { ungrouped } from "@/hooks/useInstances";
import { useI18n } from "@/i18n";
import { Icon, IconButton, Menu, type MenuEntry } from "@/ui";

/**
 * Eine Gruppe im Regal: Kopf zum Zuklappen mit Menü, darunter die Instanzen (`children`). `heading` fehlt, solange es
 * keine benannte Gruppe gibt. `span`: so viele Spalten des Regals nimmt sie ein.
 */
export function GroupSection({ name, heading, count, closed, onFold, menu, span, target, list, children }: {
  /** `null` = ohne Gruppe. */
  name: string | null; heading: boolean; count: number; closed: boolean; onFold: () => void; menu: MenuEntry[]; span: number;
  /** Hierhin würde das Gezogene fallen. */
  target: boolean; list: boolean; children: ReactNode;
}) {
  const { t } = useI18n();
  const title = name ?? ungrouped();
  return (
    <section className="lib-group" data-group={name ?? ""} data-target={target || undefined} style={{ "--span": span } as CSSProperties}>
      {heading && (
        <header>
          <h2>
            <button type="button" className="lib-fold" aria-expanded={!closed} onClick={onFold}>
              <Icon name={closed ? "right" : "down"} />
              <span className="lib-group-name">{title}</span>
              <span className="lib-count">{count}</span>
            </button>
          </h2>
          {name !== null && <Menu items={menu} trigger={<IconButton className="lib-group-more" icon="more" label={t("library.editGroupNamed", { name })} />} />}
        </header>
      )}
      {!closed && <div className={list ? "lib-lines" : "lib-models"}>{children}</div>}
    </section>
  );
}
