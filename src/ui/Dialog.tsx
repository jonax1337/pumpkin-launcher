import { useCallback, useId, type CSSProperties, type ReactNode } from "react";
import { Dialog as D } from "radix-ui";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/utils";
import { Button } from "./Button";
import { autoFocusTarget, useReturnFocus } from "./dialogBehavior";

/**
 * Läuft der Inhalt über, wird er ein benannter Bereich, den man mit der Tastatur ansteuern und rollen kann. `data-more-above` und
 * `data-more-below` ziehen eine Haarlinie an der Kante, hinter der es weitergeht.
 */
function useScrollableBody(titleId: string) {
  return useCallback((body: HTMLDivElement | null) => {
    if (!body) return;
    const region: Record<string, string> = { tabindex: "0", role: "region", "aria-labelledby": titleId };
    const update = () => {
      const scrolls = body.scrollHeight > body.clientHeight;
      for (const [name, value] of Object.entries(region)) {
        if (scrolls) body.setAttribute(name, value);
        else body.removeAttribute(name);
      }
      body.toggleAttribute("data-more-above", scrolls && body.scrollTop > 0);
      // Ein Pixel Spiel: Bei vergrößerter Darstellung endet das Rollen auf einem Bruchteil davor.
      body.toggleAttribute("data-more-below", scrolls && body.scrollTop + body.clientHeight < body.scrollHeight - 1);
    };
    update();
    // Fenster und Inhalt ändern sich unabhängig vom Rendern des Dialogs (nachgeladene Zeilen und Bilder).
    const size = new ResizeObserver(update);
    size.observe(body);
    const content = new MutationObserver(update);
    content.observe(body, { childList: true, subtree: true, characterData: true });
    body.addEventListener("scroll", update, { passive: true });
    body.addEventListener("load", update, true);
    return () => {
      size.disconnect();
      content.disconnect();
      body.removeEventListener("scroll", update);
      body.removeEventListener("load", update, true);
    };
  }, [titleId]);
}

/**
 * Dialog: Überschrift, scrollender Inhalt, Knöpfe rechts unten. Kein Kreuz: Escape, ein Klick daneben und der Abbrechen-Knopf
 * (`DialogClose` oder `DialogActions`) schließen. Startfokus: `data-autofocus` → erstes Feld → Hauptknopf → erstes Bedienbare.
 * `busy`: Die Aktion läuft und ließe sich nicht mehr aufhalten; der Dialog schließt dann nicht.
 */
export function Dialog({ open, onOpenChange, title, width, className, footer, footLeft, children, role = "dialog", describedBy, busy }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: ReactNode;
  /** Breite in px, Standard 520. */
  width?: number;
  className?: string; footer?: ReactNode; footLeft?: ReactNode; children?: ReactNode;
  /** alertdialog für Rückfragen, die eine Entscheidung verlangen. */
  role?: "dialog" | "alertdialog";
  /** id des Texts, der beim Öffnen vorgelesen wird. */
  describedBy?: string;
  busy?: boolean;
}) {
  const returnFocus = useReturnFocus(open);
  const titleId = useId();
  const body = useScrollableBody(titleId);
  return (
    <D.Root open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <D.Portal>
        <D.Overlay className="shade" />
        <D.Content
          className={cn("dialog", className)}
          style={width ? ({ "--dialog-w": `${width}px` } as CSSProperties) : undefined}
          data-kit-overlay="dialog"
          role={role}
          aria-describedby={describedBy}
          onOpenAutoFocus={(e) => {
            const target = autoFocusTarget(e.currentTarget as HTMLElement);
            if (!target) return;
            e.preventDefault();
            target.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={returnFocus}
        >
          <header><D.Title asChild><h2><span id={titleId}>{title}</span></h2></D.Title></header>
          <div ref={body} className="body border-y border-transparent focus-visible:-outline-offset-3 data-more-above:border-t-(--line) data-more-below:border-b-(--line)">{children}</div>
          {(footer || footLeft) && <footer>{footLeft && <span className="left sub">{footLeft}</span>}{footer}</footer>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/** Knopf, der den umgebenden Dialog schließt. */
export function DialogClose({ children, autoFocus, ...props }: { children: ReactNode; autoFocus?: boolean; disabled?: boolean }) {
  return <D.Close asChild><Button data-autofocus={autoFocus ? "" : undefined} {...props}>{children}</Button></D.Close>;
}

/** Üblicher Fuß: „Abbrechen“ und die Hauptaktion mit ihrem Verb. `form`: id des Formulars, das der Knopf absendet. */
export function DialogActions({ cancel, confirm, bad, form, disabled, pending, onConfirm }: {
  cancel?: ReactNode; confirm: ReactNode; bad?: boolean; form?: string; disabled?: boolean; pending?: boolean; onConfirm?: () => void;
}) {
  const { t } = useI18n();
  return (
    <>
      {/* Gefahr: Enter löst nichts Unumkehrbares aus. */}
      <DialogClose autoFocus={bad} disabled={pending}>{cancel ?? t("common.cancel")}</DialogClose>
      <Button look={bad ? undefined : "strong"} bad={bad} type={form ? "submit" : "button"} form={form} disabled={disabled || pending} onClick={onConfirm}>{confirm}</Button>
    </>
  );
}

/** Rückfrage vor einer Aktion, die sich nicht zurücknehmen lässt. `text` nennt die Folge, `confirmLabel` das Verb. */
export function ConfirmDialog({ open, onOpenChange, title, text, confirmLabel, cancelLabel, pendingLabel, pending, bad = true, onConfirm }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; text?: ReactNode; confirmLabel?: string; cancelLabel?: string; pendingLabel?: string;
  pending?: boolean; bad?: boolean; onConfirm: () => void;
}) {
  const { t } = useI18n();
  const textId = useId();
  return (
    <Dialog
      open={open} onOpenChange={onOpenChange} title={title} role={bad ? "alertdialog" : "dialog"} describedBy={text ? textId : undefined} busy={pending}
      footer={<DialogActions cancel={cancelLabel} bad={bad} pending={pending} confirm={pending ? (pendingLabel ?? t("ui.dialog.pending")) : (confirmLabel ?? t("common.delete"))} onConfirm={onConfirm} />}
    >
      {text && <div id={textId}>{text}</div>}
    </Dialog>
  );
}
