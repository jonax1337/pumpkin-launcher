import { useI18n } from "@/i18n";

/** „Danach startet {name}.“ in den Dialogen, die aus „Spielen“ heraus aufgehen; der Name bleibt als React-Knoten fett. */
export function ThenLine({ label }: { label: string }) {
  const { tAround } = useI18n();
  const [before, after] = tAround("components.account.then", "name");
  return (
    <p className="accounts-then">
      {before}
      <b>{label}</b>
      {after}
    </p>
  );
}
