import { useState } from "react";
import { useI18n } from "@/i18n";
import { Button, ButtonLink, ChoiceGroup, ChoiceRow, ContextMenu, Flag, Icon, Part, Row, RowText, SheetScroll } from "@/ui";
import { KIND_LABEL_KEYS } from "@/lib/catalog";
import { discoverUrl } from "@/lib/routes";
import { ContentIcon } from "./ContentIcon";
import { PackList } from "./PackList";
import type { ContentModel } from "./useInstanceContent";

/** Schicht Aussehen: Ressourcenpakete in ihrer Reihenfolge und der eine Shader, den Iris lädt. */
export function LookLayer({ model }: { model: ContentModel }) {
  const { t } = useI18n();
  const { instance, packs } = model;
  const [said, say] = useState("");
  const hasPacks = instance.mods.some((m) => m.kind === "resourcepack");
  const add = (tab: "resourcepack" | "shader") => discoverUrl({ tab, instance: instance.id });
  return (
    <SheetScroll>
      <div className="sr" role="status" aria-live="polite">{said}</div>
      <Part
        title={<>{t(KIND_LABEL_KEYS.resourcepack)}{packs.active.length > 1 && <span className="sub ml-2.5">{t("build.look.priority")}</span>}</>}
        end={<ButtonLink icon="plus" to={add("resourcepack")}>{t("build.look.addPack")}</ButtonLink>}
      />
      {hasPacks ? <PackList model={model} say={say} /> : <p className="sub content-none">{t("build.look.noPacks")}</p>}
      {hasPacks && packs.failed && <p className="sub content-none">{t("detail.content.resourcePackHint")}</p>}
      {instance.loader !== "vanilla" && (
        <>
          <Part title={t(KIND_LABEL_KEYS.shader)} end={<ButtonLink icon="plus" to={add("shader")}>{t("build.look.addShader")}</ButtonLink>} />
          <Shaders model={model} />
        </>
      )}
    </SheetScroll>
  );
}

function Shaders({ model }: { model: ContentModel }) {
  const { t } = useI18n();
  const { instance, packs, titleOf, iconOf } = model;
  const { shaderFile } = packs;
  const shaders = instance.mods.filter((m) => m.kind === "shader");
  const chosen = shaders.find((m) => m.fileName === shaderFile);
  // Von Hand abgelegt: Iris lädt ihn, die Inhaltsliste kennt ihn nicht.
  const unlisted = shaderFile && !chosen ? shaderFile : null;
  const active = chosen?.enabled ? chosen : null;
  const disabled = model.locked || !packs.available;
  return (
    <>
      {(active || unlisted) && <ShaderProblem model={model} />}
      <ChoiceGroup label={t(KIND_LABEL_KEYS.shader)}>
        <ChoiceRow checked={!active && !unlisted} disabled={disabled} onClick={() => void model.chooseShader(null)}>
          <span className="ico blank"><Icon name="sun" /></span>
          <RowText title={t("build.look.noShader")} />
        </ChoiceRow>
        {shaders.map((mod) => (
          <ContextMenu key={mod.id} items={model.menuFor(mod)}>
            <ChoiceRow checked={mod === active} disabled={disabled} onClick={() => void model.chooseShader(mod)}>
              <ContentIcon mod={mod} url={iconOf(mod)} />
              <RowText title={titleOf(mod)} sub={mod.version} />
            </ChoiceRow>
          </ContextMenu>
        ))}
        {unlisted && (
          <ChoiceRow checked disabled={disabled}>
            <span className="ico blank"><Icon name="sun" /></span>
            <RowText title={t("detail.packs.unknownShader", { name: unlisted })} />
          </ChoiceRow>
        )}
      </ChoiceGroup>
    </>
  );
}

/** Der gewählte Shader bleibt ohne Iris aus; wo es Iris nicht gibt, hilft auch kein Knopf. */
function ShaderProblem({ model: { shaderProblem, locked, bringIris } }: { model: ContentModel }) {
  const { t } = useI18n();
  if (!shaderProblem) return null;
  const { kind } = shaderProblem;
  const supported = kind !== "shadersUnsupported";
  return (
    <Row>
      <div className="main"><Flag tone="warn" icon="warn">{supported ? t("build.look.needsIris") : shaderProblem.text}</Flag></div>
      {supported && (
        <Button disabled={locked} onClick={bringIris}>
          {t(kind === "irisOff" ? "detail.content.turnIrisOn" : "detail.content.addIris")}
        </Button>
      )}
    </Row>
  );
}
