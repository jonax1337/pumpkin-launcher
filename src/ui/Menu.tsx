/**
 * Menüs: Dropdown, Kontextmenü und Auswahl mit denselben Einträgen. Radix liefert Tastatur und Lage; dazu kommen Fokus-Rückgabe,
 * das Textmenü in Feldern und die Menü-Herkunft für Dialoge.
 */
import { useRef, useState, type ComponentProps, type FocusEvent, type KeyboardEvent, type ReactNode, type SyntheticEvent } from "react";
import { ContextMenu as CM, DropdownMenu as DM } from "radix-ui";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";
import { markMenuClosed, rememberMenuOrigin } from "./menuOrigin";
import { FOCUSABLE, hasContent } from "./util";
import { captureTextContext, restoreTextContext, textMenuEntries, type TextContext } from "./textMenu";
import type { IconName } from "./icons";

/**
 * "-" = Trenner, { label } = Gruppentitel, { items } = Untermenü, sonst Eintrag
 * (`lead` ersetzt das Icon, z. B. ein Avatar; `sub` = zweite Zeile; `onPoint`: jemand zeigt darauf, Gelegenheit, schon zu lesen).
 */
export type MenuEntry =
  | "-"
  | { label: string }
  | { id: string; text: ReactNode; icon?: IconName; disabled?: boolean; items: MenuEntry[] }
  | { id: string; text: ReactNode; icon?: IconName; bad?: boolean; disabled?: boolean; onSelect: () => void; onPoint?: () => void; sub?: ReactNode; lead?: ReactNode; checked?: boolean };

/** Dropdown- und Kontextmenü von Radix haben dieselben Bausteine. */
export type MenuKit = typeof DM | typeof CM;

function entries(list: MenuEntry[], kit: MenuKit): ReactNode[] {
  return list.map((e, i) => {
    if (e === "-") return <DM.Separator key={`s${i}`} className="menu-line" />;
    if ("label" in e) return <DM.Label key={`l${i}`} className="menu-title">{e.label}</DM.Label>;
    if ("items" in e) return subMenu(e, kit);
    return (
      <KitItem key={e.id} kit={kit} icon={e.icon} bad={e.bad} lead={e.lead} sub={e.sub} checked={e.checked} disabled={e.disabled} onFocus={e.onPoint} onSelect={e.onSelect}>
        {hasContent(e.sub) ? e.text : <span className="ell">{e.text}</span>}
      </KitItem>
    );
  });
}

function subMenu(e: Extract<MenuEntry, { items: MenuEntry[] }>, M: MenuKit) {
  return (
    <M.Sub key={e.id}>
      <M.SubTrigger className="menu-item" disabled={e.disabled}>
        {e.icon && <Icon name={e.icon} size={18} />}
        <span className="ell">{e.text}</span>
        <Icon name="right" size={18} className="ml-auto" />
      </M.SubTrigger>
      <M.Portal>
        <M.SubContent className="menu" sideOffset={4} collisionPadding={8} onContextMenu={suppressContextMenu}>
          {entries(e.items, M)}
        </M.SubContent>
      </M.Portal>
    </M.Sub>
  );
}

export type ItemLook = {
  /** Mehr Höhe (zwei Zeilen/Vorschaubild); mit `sub` oder `lead` automatisch. */
  tall?: boolean;
  bad?: boolean;
  /** Bild vor dem Text, ersetzt `icon`. */
  lead?: ReactNode;
  icon?: IconName;
  /** Zweite Zeile; `children` steht dann fett darüber. */
  sub?: ReactNode;
  checked?: boolean;
};

/** Ein Eintrag für beide Menüarten: Radix-Item mit Look; ohne `sub` steht `children` unverändert da. */
export function KitItem({ kit: M, className, tall, bad, lead, icon, sub, checked, children, ...props }: ItemLook & { kit: MenuKit } & ComponentProps<typeof DM.Item>) {
  const two = hasContent(sub);
  const isTall = !!(tall || two || lead);
  return (
    <M.Item
      className={cn("menu-item", isTall && "py-2", className)}
      data-tone={bad ? "bad" : undefined}
      {...(checked !== undefined && { role: "menuitemcheckbox", "aria-checked": checked })}
      {...props}
    >
      {lead ?? (icon && <Icon name={icon} size={18} />)}
      {two ? <span className="min-w-0 flex-1"><span className="ell block">{children}</span><small className="ell">{sub}</small></span> : children}
      {checked && <Icon name="check" size={18} className="ml-auto" />}
    </M.Item>
  );
}

/**
 * Radix fokussiert die Menüfläche, wenn der Zeiger einen Eintrag verlässt – auch noch während der Ausblend-Animation,
 * wenn der Eintrag gerade einen Dialog geöffnet hat (dessen Scrim schiebt sich unter den Zeiger). Dann geht der Fokus
 * mit der Fläche verloren. Ein geschlossenes Menü gibt den Fokus deshalb sofort zurück.
 */
function keepFocusWhenClosed(e: FocusEvent<HTMLDivElement>) {
  if (e.target !== e.currentTarget || e.currentTarget.dataset.state !== "closed") return;
  const prev = e.relatedTarget;
  if (prev instanceof HTMLElement && prev.isConnected) prev.focus({ preventScroll: true });
}

function suppressContextMenu(event: SyntheticEvent) {
  event.preventDefault();
  event.stopPropagation();
}

function isContextMenuKey(event: KeyboardEvent<HTMLElement>) {
  return event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");
}

function dispatchContextMenu(target: Element, x: number, y: number) {
  target.dispatchEvent(new MouseEvent("contextmenu", {
    bubbles: true, cancelable: true, clientX: x, clientY: y,
  }));
}

export type MenuProps = {
  trigger: ReactNode; items?: MenuEntry[]; align?: "start" | "end";
  className?: string; open?: boolean; onOpenChange?: (o: boolean) => void; children?: ReactNode;
};

/** Dropdown-Menü an einem Auslöser. Einträge über `items` oder frei als `children` (MenuItem, MenuSep, MenuLabel). */
export function Menu({ trigger, items, align = "end", className, open, onOpenChange, children }: MenuProps) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <DM.Root
      open={open}
      onOpenChange={(o) => {
        if (o) rememberMenuOrigin(ref.current ?? (document.activeElement as HTMLElement | null));
        else markMenuClosed();
        onOpenChange?.(o);
      }}
      modal={false}
    >
      <DM.Trigger asChild ref={ref}>{trigger}</DM.Trigger>
      <DM.Portal>
        <DM.Content className={cn("menu", className)} align={align} sideOffset={6} collisionPadding={8} onFocus={keepFocusWhenClosed}>
          {items && entries(items, DM)}
          {children}
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}

/** Kontextmenü (Rechtsklick) mit denselben Einträgen. */
export function ContextMenu({ items, children, includePortals = false }: { items: MenuEntry[]; children: ReactNode; includePortals?: boolean }) {
  const [textContext, setTextContext] = useState<TextContext>();
  const originRef = useRef<HTMLElement | null>(null);
  const interactedOutsideRef = useRef(false);
  const portalTargetRef = useRef<Element | null>(null);

  function dispatchPortalMenu(root: HTMLElement, target: Element, x: number, y: number) {
    portalTargetRef.current = target;
    try {
      dispatchContextMenu(root, x, y);
    } finally {
      portalTargetRef.current = null;
    }
  }

  function isForeignPortal(root: HTMLElement, target: EventTarget) {
    return includePortals && target instanceof Element && !root.contains(target)
      && !target.closest('[data-context-menu-trigger], [role="menu"]');
  }

  function recordTarget(root: HTMLElement, target: Element) {
    const context = captureTextContext(target);
    setTextContext(context);
    const hit = target.closest<HTMLElement>(FOCUSABLE);
    const origin = hit && (includePortals || root.contains(hit)) ? hit
      : root.matches(FOCUSABLE) ? root : root.querySelector<HTMLElement>(FOCUSABLE);
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    originRef.current = context ? context.field ?? (context.editable ? context.target : previousFocus) : origin;
    rememberMenuOrigin(originRef.current);
    interactedOutsideRef.current = false;
  }

  return (
    <CM.Root modal={false} onOpenChange={(o) => !o && markMenuClosed()}>
      <CM.Trigger
        asChild
        data-context-menu-trigger=""
        onContextMenuCapture={(e) => {
          if (e.defaultPrevented || !isForeignPortal(e.currentTarget as HTMLElement, e.target)) return;
          suppressContextMenu(e);
          dispatchPortalMenu(e.currentTarget as HTMLElement, e.target as Element, e.clientX, e.clientY);
        }}
        onKeyDownCapture={(e) => {
          if (e.defaultPrevented || !isContextMenuKey(e)) return;
          if (!isForeignPortal(e.currentTarget as HTMLElement, e.target)) return;
          suppressContextMenu(e);
          const target = e.target as Element;
          const rect = target.getBoundingClientRect();
          dispatchPortalMenu(e.currentTarget as HTMLElement, target, rect.left, rect.bottom);
        }}
        onContextMenu={(e) => {
          if (e.defaultPrevented) return;
          const root = e.currentTarget as HTMLElement;
          if (!(e.target instanceof Element)) return;
          if ((!includePortals && !root.contains(e.target)) || e.target.closest('[role="menu"]')) {
            suppressContextMenu(e);
            return;
          }
          recordTarget(root, portalTargetRef.current ?? e.target);
          e.stopPropagation();
        }}
        onPointerDown={(e) => {
          if (e.defaultPrevented || e.pointerType === "mouse") return;
          const root = e.currentTarget as HTMLElement;
          if (!(e.target instanceof Element) || (!includePortals && !root.contains(e.target))) return;
          recordTarget(root, e.target);
          e.stopPropagation();
        }}
        onKeyDown={(e) => {
          if (e.defaultPrevented || !isContextMenuKey(e)) return;
          const root = e.currentTarget as HTMLElement;
          if (!(e.target instanceof Element) || (!includePortals && !root.contains(e.target))) return;
          const rect = e.target.getBoundingClientRect();
          dispatchContextMenu(e.target, rect.left, rect.bottom);
          suppressContextMenu(e);
        }}
      >
        {children}
      </CM.Trigger>
      <CM.Portal>
        <CM.Content
          className="menu"
         
          collisionPadding={8}
          onFocus={keepFocusWhenClosed}
          onContextMenu={suppressContextMenu}
          onInteractOutside={() => { interactedOutsideRef.current = true; }}
          onCloseAutoFocus={(e) => {
            if (interactedOutsideRef.current) return;
            e.preventDefault();
            const active = document.activeElement;
            if (active instanceof HTMLElement && active !== document.body && !active.closest('[role="menu"]')) return;
            originRef.current?.isConnected && originRef.current.focus({ preventScroll: true });
            if (textContext) restoreTextContext(textContext);
          }}
        >
          {entries(textContext ? textMenuEntries(textContext) : items, CM)}
        </CM.Content>
      </CM.Portal>
    </CM.Root>
  );
}
