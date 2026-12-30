import { AddOfflineDialog } from "./AddOfflineDialog";
import { MsLoginDialog } from "./MsLoginDialog";
import { SignOutDialog } from "./SignOutDialog";

/** Die Konto-Dialoge, einmal im Layout: Auch der erste Start öffnet sie, wenn die Titelleiste noch kein Kontomenü zeigt. */
export function AccountDialogs() {
  return (
    <>
      <MsLoginDialog />
      <AddOfflineDialog />
      <SignOutDialog />
    </>
  );
}
