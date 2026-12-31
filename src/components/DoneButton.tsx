import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
import { toast } from "sonner";
import { Button, Icon } from "@/ui";
import { copyText } from "@/lib/clipboard";
import { cn } from "@/lib/utils";

/** So lange steht die Antwort auf dem Knopf. */
const DONE_MS = 4000;

/**
 * Die Antwort auf einen Knopf: `confirm` zeigt sie eine Weile auf ihm (`done`). Ist er dann nicht mehr da (Bereich gewechselt,
 * Dialog zu), kommt sie als Meldung.
 */
export function useDone() {
  const [done, setDone] = useState("");
  const shown = useRef(false);
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(""), DONE_MS);
    return () => clearTimeout(timer);
  }, [done]);
  const confirm = useCallback((answer: string) => (shown.current ? setDone(answer) : void toast.success(answer)), []);
  return [done, confirm] as const;
}

/** Knopf, der sein Ergebnis selbst sagt. Beide Beschriftungen liegen übereinander, so springt seine Breite nicht. */
export function DoneButton({ done, doneLabel, icon, children, ...props }: ComponentProps<typeof Button> & { done: boolean; doneLabel: string }) {
  const face = (shown: boolean) => cn("col-start-1 row-start-1 inline-flex items-center justify-center gap-2", !shown && "invisible");
  return (
    <>
      <Button {...props}>
        <span className="grid">
          <span className={face(!done)}>
            {icon && <Icon name={icon} />}
            {children}
          </span>
          <span className={face(done)}>
            <Icon name="check" />
            {doneLabel}
          </span>
        </span>
      </Button>
      <span role="status" className="sr">{done ? doneLabel : ""}</span>
    </>
  );
}

/** „Kopieren“, das auf dem Knopf mit `copied` antwortet. */
export function CopyButton({ text, copied, children, ...props }: Omit<ComponentProps<typeof Button>, "icon" | "onClick"> & { text: string; copied: string }) {
  const [done, confirm] = useDone();
  return (
    <DoneButton {...props} icon="copy" done={!!done} doneLabel={copied} onClick={() => copyText(text, () => confirm(copied))}>
      {children}
    </DoneButton>
  );
}
