import { cn } from "@/lib/utils";
import { ICONS, type IconName } from "./icons";

/** Symbol in Textfarbe; Schmuck neben Text und deshalb für Vorleser verborgen. 20 px ist der Standard, 18 in Menüs, 16 in Zustandszeilen. */
export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={cn("icon", className)} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
  );
}
