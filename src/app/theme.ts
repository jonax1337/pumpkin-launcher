import { useSyncExternalStore } from "react";
import { useSettings } from "@/store/settings";

const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
const subscribe = (notify: () => void) => {
  systemDark.addEventListener("change", notify);
  return () => systemDark.removeEventListener("change", notify);
};

/** Zeigt die Oberfläche gerade Nacht? Folgt der Einstellung, bei „System“ dem Betriebssystem. */
export function useNight() {
  const theme = useSettings((s) => s.theme);
  const system = useSyncExternalStore(subscribe, () => systemDark.matches);
  return theme === "system" ? system : theme === "night";
}
