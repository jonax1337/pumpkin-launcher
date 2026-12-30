import { loaderLine } from "@/components/common";
import { ErrorBox } from "@/components/ErrorBox";
import { useConfirmTarget } from "@/hooks/useConfirmTarget";
import { useDeleteTemplate, useExportTemplate, useImportTemplate, useTemplates } from "@/hooks/useTemplates";
import { useI18n } from "@/i18n";
import { Button, ChoiceGroup, ChoiceRow, ConfirmDialog, Empty, IconButton, Menu, RowText, SheetFoot, SheetScroll, type MenuEntry } from "@/ui";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { hash } from "@/lib/hash";
import { uniqueName } from "@/lib/names";
import type { Template } from "@/lib/types";
import { runJob } from "./job";
import { SkelRows } from "./OwnSteps";
import { landscapeAmong } from "./ownPlan";
import type { Created, Way, WayContext } from "./way";

function TemplateList({ templates, chosen, onChoose }: { templates: Template[]; chosen: Template; onChoose: (id: string | null) => void }) {
  const { t } = useI18n();
  const remove = useDeleteTemplate();
  const exportTemplate = useExportTemplate();
  const removal = useConfirmTarget<Template>();
  const menuOf = (template: Template): MenuEntry[] => [
    ...(api.capabilities.exportInstance
      ? [{ id: "export", icon: "upload", text: t("components.instance.exportEllipsis"), disabled: exportTemplate.isPending, onSelect: () => exportTemplate.mutate(template) } as const, "-" as const]
      : []),
    { id: "delete", icon: "trash", text: t("common.delete"), bad: true, onSelect: () => removal.ask(template) },
  ];
  function confirmed(template: Template, close: () => void) {
    remove.mutate(template.id, {
      onSuccess: () => {
        if (template.id === chosen.id) onChoose(null);
        close();
      },
    });
  }
  return (
    <>
      <ChoiceGroup label={t("components.newInstance.tab.template")}>
        {templates.map((template) => (
          <div key={template.id} className="new-with-more">
            <ChoiceRow checked={template.id === chosen.id} onClick={() => onChoose(template.id)}>
              <RowText title={template.name} sub={loaderLine(template)} />
              <span className="sub">{t("create.template.saved", { date: formatDate(template.createdAt) })}</span>
            </ChoiceRow>
            <Menu items={menuOf(template)} trigger={<IconButton icon="more" label={t("create.moreFor", { name: template.name })} />} />
          </div>
        ))}
      </ChoiceGroup>
      <ConfirmDialog
        {...removal.dialogProps({
          title: ({ name }) => t("components.template.deleteQuotedTitle", { name }),
          text: () => t("components.template.deleteText"),
          pending: remove.isPending,
          onConfirm: confirmed,
        })}
      />
    </>
  );
}

/** Eine gespeicherte Vorlage nachbauen; Vorlagen lassen sich hier auch exportieren, importieren und löschen. */
export function useTemplateWay({ params, patch, names, fresh, target }: WayContext): Way {
  const { t } = useI18n();
  const query = useTemplates();
  const importTemplate = useImportTemplate();
  const templates = query.data ?? [];
  const chosen = templates.find(({ id }) => id === params.get("template")) ?? templates.at(0);

  async function create(name: string): Promise<Created[]> {
    if (!chosen) return [];
    const instance = await runJob({
      target,
      name,
      label: t("components.newInstance.createTemplateTask", { name }),
      doneLabel: t("components.newInstance.createTemplateTaskDone", { name }),
      cancellable: true,
      run: (operationId) => api.templateCreateInstance(chosen.id, name, operationId),
    });
    return instance ? [{ instance, landscape: landscapeAmong(fresh, hash(chosen.id)) }] : [];
  }

  function list() {
    if (query.error) return <ErrorBox title={t("components.template.loadFailed")} error={query.error} onRetry={() => void query.refetch()} />;
    if (query.isPending) return <SkelRows n={3} />;
    if (!chosen) return <Empty title={t("components.template.noneYet")}>{t("create.template.noneText")}</Empty>;
    return <TemplateList templates={templates} chosen={chosen} onChoose={(id) => patch({ template: id })} />;
  }

  return {
    target, create,
    plans: chosen ? [{
      id: chosen.id,
      name: uniqueName(chosen.name, names),
      landscape: landscapeAmong(fresh, hash(chosen.id)),
      facts: [t(chosen.modCount === 1 ? "components.template.entryCount.one" : "components.template.entryCount.other", { n: chosen.modCount })],
    }] : [],
    content: (
      <>
        <SheetScroll className={chosen && "new-near"}>{list()}</SheetScroll>
        {api.capabilities.pickPaths && (
          <SheetFoot className="justify-end">
            <Button icon="import" iconSize={18} disabled={importTemplate.isPending} onClick={() => importTemplate.mutate()}>{t("create.template.import")}</Button>
          </SheetFoot>
        )}
      </>
    ),
  };
}
