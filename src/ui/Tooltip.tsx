/** Tooltips: Beschriftung von Symbolknöpfen und Volltext abgeschnittener Namen. Mechanik in tipBase.tsx. */
import { TipBase, TipScope, TruncBase, type TipProps, type TruncProps } from "./tipBase";

export { TipProvider } from "./tipBase";

/** `describe`: Der Text sagt mehr als die Beschriftung und wird deshalb auch vorgelesen. */
export const Tip = (props: TipProps) => <TipScope><TipBase {...props} contentClass="tip" /></TipScope>;

/** Einzeiliger Text, der den vollen Wortlaut als Tooltip zeigt, sobald er nicht passt. */
export const Trunc = (props: TruncProps) => <TipScope><TruncBase {...props} truncClass="ell" tipClass="tip" /></TipScope>;
