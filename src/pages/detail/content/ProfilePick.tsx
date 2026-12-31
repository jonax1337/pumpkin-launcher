import { useState } from "react";
import { useModProfiles } from "@/hooks/useModProfiles";
import { useI18n } from "@/i18n";
import { Menu, PickButton, type MenuEntry } from "@/ui";
import { activeProfileOf, isModified } from "@/lib/modProfiles";
import type { Instance, ModProfile } from "@/lib/types";
import { ProfileDialog, type ProfileDialogTarget } from "./ProfileDialog";

/**
 * Profile der Inhalte: Wählen schaltet die Inhalte auf den gespeicherten Stand; dazu zurücksetzen, den jetzigen Stand speichern,
 * umbenennen und löschen. Ein Profil fügt nichts hinzu und entfernt nichts.
 */
export function ProfilePick({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const profiles = useModProfiles(instance);
  const [dialog, setDialog] = useState<ProfileDialogTarget | null>(null);
  const active = activeProfileOf(instance);
  const modified = isModified(instance);
  const others = instance.modProfiles.filter((p) => p !== active);

  // Solange gespeichert wird, ruhen die Einträge, nicht der Auslöser: der blinkte sonst bei jedem Schalter der Liste.
  const { pending } = profiles;
  const manage = (profile: ModProfile): MenuEntry[] => [
    { id: `rename-${profile.id}`, text: t("build.profile.rename", { name: profile.name }), icon: "edit", disabled: pending, onSelect: () => setDialog({ type: "rename", profile }) },
    { id: `delete-${profile.id}`, text: t("build.profile.delete", { name: profile.name }), icon: "trash", bad: true, disabled: pending, onSelect: () => setDialog({ type: "delete", profile }) },
  ];
  const items: MenuEntry[] = [
    ...instance.modProfiles.map((profile) => ({ id: profile.id, text: profile.name, checked: profile === active, disabled: pending, onSelect: () => profiles.apply(profile) })),
    ...(instance.modProfiles.length ? ["-" as const] : []),
    ...(active && modified ? [{ id: "reset", text: t("modProfiles.reset", { name: active.name }), icon: "refresh" as const, disabled: pending, onSelect: () => profiles.apply(active) }] : []),
    { id: "save", text: t("build.profile.save"), icon: "plus", disabled: pending, onSelect: () => setDialog({ type: "save" }) },
    ...(active ? manage(active) : []),
    ...(others.length ? [{ id: "others", text: t("build.profile.others"), icon: "list" as const, items: others.map((p) => ({ id: p.id, text: p.name, items: manage(p) })) }] : []),
  ];

  const name = active && (modified ? t("build.profile.modified", { name: active.name }) : active.name);
  return (
    <>
      <Menu items={items} align="start" trigger={<PickButton className="max-w-[240px]" disabled={locked} label={name && t("modProfiles.label")} value={name ?? t("modProfiles.label")} />} />
      {dialog && <ProfileDialog target={dialog} instance={instance} profiles={profiles} onClose={() => setDialog(null)} />}
    </>
  );
}
