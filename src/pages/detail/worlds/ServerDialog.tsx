import { useRef, useState, type FormEvent } from "react";
import { useDebounced } from "@/hooks/useDebounced";
import { useSaveServer } from "@/hooks/useWorlds";
import { useI18n, type TKey } from "@/i18n";
import { Dialog, DialogActions, LabeledField, Segments, TextField } from "@/ui";
import { cleanServerAddress, isValidServerAddress, serverNameFromAddress, SERVER_ADDRESS_MAX_LENGTH } from "@/lib/serverAddress";
import type { Server } from "@/lib/types";

const FORM_ID = "worlds-server-form";
const NAME_MAX_LENGTH = 64;
/** Pause beim Tippen, nach der die Adresse beurteilt wird. */
const TYPING_MS = 450;

type TexturePolicy = "prompt" | "accept" | "reject";

/** Ressourcenpakete des Servers, wie im Spiel unter „Server bearbeiten“; `accept` ist der Wert von `acceptTextures`. */
const TEXTURE_POLICIES: { value: TexturePolicy; accept: boolean | null; label: TKey }[] = [
  { value: "prompt", accept: null, label: "detail.servers.textures.ask" },
  { value: "accept", accept: true, label: "detail.servers.textures.allow" },
  { value: "reject", accept: false, label: "detail.servers.textures.reject" },
];

/** Server hinzufügen (`index: null`) oder den an dieser Stelle der Liste bearbeiten. */
export function ServerDialog({ instanceId, servers, index, onClose }: {
  instanceId: string; servers: Server[]; index: number | null; onClose: () => void;
}) {
  const { t } = useI18n();
  const server: Server = (index === null ? undefined : servers[index]) ?? { name: "", address: "", icon: null, acceptTextures: null };
  const [address, setAddress] = useState(server.address);
  const [name, setName] = useState(server.name);
  const [policy, setPolicy] = useState(TEXTURE_POLICIES.find((p) => p.accept === server.acceptTextures)?.value ?? "prompt");
  const [submitted, setSubmitted] = useState(false);
  const settled = useDebounced(address, TYPING_MS);
  const addressField = useRef<HTMLInputElement>(null);
  const save = useSaveServer(instanceId);
  const cleaned = cleanServerAddress(address);

  /** Was gegen die Adresse spricht. Doppelte aus dem Spiel darf man behalten, nur keine neuen eintragen. */
  function fault() {
    if (!cleaned) return t("worlds.addressMissing");
    if (!isValidServerAddress(cleaned)) return t("worlds.addressInvalid");
    const same = (other: string) => cleanServerAddress(other).toLowerCase() === cleaned.toLowerCase();
    const twin = same(server.address) ? undefined : servers.find((other) => same(other.address));
    return twin ? t("worlds.addressTaken", { name: twin.name || twin.address }) : null;
  }

  const error = submitted || (cleaned !== "" && settled === address) ? fault() : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (fault()) {
      setSubmitted(true);
      addressField.current?.focus();
      return;
    }
    const acceptTextures = TEXTURE_POLICIES.find((p) => p.value === policy)?.accept ?? null;
    const typed = name.trim() || serverNameFromAddress(cleaned).slice(0, NAME_MAX_LENGTH);
    save.mutate({ index, server: { ...server, name: typed, address: cleaned, acceptTextures } }, { onSuccess: onClose });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t(index === null ? "detail.servers.addTitle" : "detail.servers.editTitle")}
      footer={<DialogActions form={FORM_ID} pending={save.isPending} confirm={t(index === null ? "common.add" : "common.save")} />}
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <LabeledField label={t("detail.servers.addressLabel")} error={error}>
          {(field) => (
            <TextField {...field} ref={addressField} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={SERVER_ADDRESS_MAX_LENGTH} placeholder={t("worlds.addressPlaceholder")} />
          )}
        </LabeledField>
        <LabeledField label={t("common.name")}>
          {(field) => <TextField {...field} value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX_LENGTH} />}
        </LabeledField>
        <div>
          <span className="label">{t("detail.servers.texturePolicyLabel")}</span>
          <Segments
            label={t("detail.servers.texturePolicyLabel")}
            value={policy}
            onChange={setPolicy}
            items={TEXTURE_POLICIES.map(({ value, label }) => ({ value, label: t(label) }))}
          />
        </div>
      </form>
    </Dialog>
  );
}
