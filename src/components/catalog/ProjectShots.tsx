import { useState, type CSSProperties } from "react";
import { ImageViewer } from "@/components/ImageViewer";
import { useI18n } from "@/i18n";
import type { GalleryImage } from "@/lib/content-types";
import { isTrustedImageUrl } from "@/lib/image-hosts";

/** So viele Bilder stehen in der Projektansicht, das erste groß; alle zeigt die große Ansicht. */
const SHOWN = 4;

/** Bilder der Projektseite, nur von vertrauten Hosts wie in den Beschreibungen: Jeder andere sähe die IP-Adresse des Spielers. */
export function ProjectShots({ images, project }: { images: GalleryImage[]; project: string }) {
  const { t } = useI18n();
  const [at, setAt] = useState<number | null>(null);
  const trusted = images.filter((image) => isTrustedImageUrl(image.url));
  const shown = trusted.slice(0, SHOWN), hidden = trusted.length - shown.length;
  if (!shown.length) return null;
  return (
    <>
      <div className="project-shots" data-count={shown.length} style={{ "--n": Math.max(1, shown.length - 1) } as CSSProperties}>
        {shown.map((image, i) => (
          <button key={image.url} type="button" aria-label={t("discover.project.enlarge", { n: i + 1 })} onClick={() => setAt(i)}>
            <img src={image.url} alt="" draggable={false} referrerPolicy="no-referrer" />
            {hidden > 0 && i === shown.length - 1 && <span>+{hidden}</span>}
          </button>
        ))}
      </div>
      {at !== null && (
        <ImageViewer
          images={trusted.map(({ url, title, description }, i) => ({
            src: url, title: title ?? undefined, description: description ?? undefined, alt: title ?? t("components.detail.galleryImage", { n: i + 1, project }),
          }))}
          index={at} onIndexChange={setAt} onClose={() => setAt(null)}
        />
      )}
    </>
  );
}
