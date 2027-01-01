import type { ReactNode } from "react";
import { Icon, SheetFoot } from "@/ui";

/** Warum die Instanz gerade keine Änderung zulässt. Steht am Fuß des Bogens: So verschiebt sich darüber nichts. */
export function LockFoot({ children }: { children: ReactNode }) {
  return (
    <SheetFoot role="status">
      <Icon name="lock" />
      <p>{children}</p>
    </SheetFoot>
  );
}
