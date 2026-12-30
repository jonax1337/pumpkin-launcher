import { useState } from "react";
import { useCommitOnUnmount } from "@/hooks/useCommitOnUnmount";
import { useI18n } from "@/i18n";
import { Select, TextField } from "@/ui";
import { blurOnEnter } from "@/lib/dom";
import type { GameWindow } from "@/lib/types";
import "./window.css";

type Size = { width: number; height: number };

/** Vorschlag, wenn zum ersten Mal „Feste Größe“ gewählt wird. */
const DEFAULT_SIZE: Size = { width: 1280, height: 720 };
/** Fünf Stellen reichen für jede Auflösung. */
const SIZE_FIELD_MAX_DIGITS = 5;

const validSize = ({ width, height }: Size) => Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0;

/**
 * Fenster beim Start: wie Minecraft es öffnet (`defaultLabel` nennt das anders, wo eine Vorgabe des Launchers gilt), feste
 * Größe oder Vollbild. Die Größe speichert beim Verlassen des Felds oder der Seite, Ungültiges springt zurück.
 */
export function WindowChooser({ value, onChange, defaultLabel, disabled }: {
  name: string; value: GameWindow; onChange: (window: GameWindow) => void; defaultLabel?: string; disabled?: boolean;
}) {
  const { t } = useI18n();
  const sized = value.type === "size";
  const saved = sized ? value : DEFAULT_SIZE;
  const [width, setWidth] = useState(String(saved.width));
  const [height, setHeight] = useState(String(saved.height));
  const draft = { type: "size" as const, width: Number(width), height: Number(height) };

  function commitSize() {
    if (!validSize(draft)) {
      setWidth(String(saved.width));
      setHeight(String(saved.height));
    } else if (draft.width !== saved.width || draft.height !== saved.height) {
      onChange(draft);
    }
  }

  // Nur bei fester Größe: sonst überschriebe ein alter Entwurf beim Verlassen die Wahl.
  useCommitOnUnmount(() => {
    if (sized) commitSize();
  });

  const sizeField = (label: string, text: string, setText: (v: string) => void) => (
    <TextField
      className="window-size"
      inputMode="numeric"
      maxLength={SIZE_FIELD_MAX_DIGITS}
      aria-label={label}
      disabled={disabled}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commitSize}
      onKeyDown={blurOnEnter}
    />
  );

  return (
    <>
      {sized && (
        <span className="flex items-center gap-1.5">
          {sizeField(t("detail.settings.windowWidthAria"), width, setWidth)}
          <span aria-hidden="true">×</span>
          {sizeField(t("detail.settings.windowHeightAria"), height, setHeight)}
        </span>
      )}
      <Select
        ariaLabel={t("detail.settings.windowLabel")}
        disabled={disabled}
        value={value.type}
        options={[
          { value: "default", label: defaultLabel ?? t("instanceSettings.window.asLastPlayed") },
          { value: "size", label: t("detail.settings.windowFixedSize") },
          { value: "fullscreen", label: t("detail.settings.windowFullscreen") },
        ]}
        onChange={(type) => onChange(type === "size" ? draft : { type })}
      />
    </>
  );
}
