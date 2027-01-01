import { cn } from '@/lib/utils';
import mark from '../../branding/pumpkin-launcher/assets/mark.svg';
import smallMark from '../../branding/pumpkin-launcher/assets/mark-small.svg';

/** Darunter verschwimmen die Blöcke des großen Zeichens; die kleine Fassung hat weniger und größere. */
const FULL_MARK_FROM = 32;

/** Der Block-Kürbis. Trägt keinen Text: der Name steht daneben oder im Umfeld. */
export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  return <img className={cn('brand-mark', className)} src={size < FULL_MARK_FROM ? smallMark : mark} width={size} height={size} alt="" aria-hidden />;
}

/** Wortmarke als Text; Farbe und Größe kommen vom Ort, an dem sie steht. */
export function BrandName({ className }: { className?: string }) {
  return <span className={cn('brand-name', className)}>Pumpkin</span>;
}

