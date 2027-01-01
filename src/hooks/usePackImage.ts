import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { catalogApi } from "@/lib/catalogApi";
import { importedImage, packImageUrl, packProject } from "@/lib/packImage";
import type { Instance } from "@/lib/types";
import { usePackImages } from "@/store/packImages";

/** Adresse des Bildes, das die Instanz von ihrem Modpack hat; `null`: Sie hat keines, `undefined`: noch nicht bekannt. */
export function usePackImage(instance: Instance): string | null | undefined {
  const pack = packProject(instance.modpack);
  const key = pack && `${pack.source}:${pack.projectId}`;
  const project = useQuery({ ...catalogApi(pack?.source ?? "modrinth").projectQuery(pack?.projectId ?? ""), enabled: !!pack });
  const remembered = usePackImages((s) => (key ? s.urls[key] : null));
  const remember = usePackImages((s) => s.remember);
  const url = pack ? packImageUrl(project, remembered) : importedImage(instance);
  useEffect(() => {
    if (key && project.data) remember(key, project.data.icon_url || null);
  }, [key, project.data, remember]);
  return url;
}
