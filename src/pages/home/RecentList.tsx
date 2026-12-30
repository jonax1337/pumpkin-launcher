import { Link } from "react-router";
import { useInstanceMenu } from "@/components/instance";
import { InstanceState } from "@/components/play/InstanceState";
import { usePlayAction } from "@/components/play/usePlayAction";
import { Thumb } from "@/components/Thumb";
import { useBackgroundUpdates } from "@/hooks/useContent";
import { useI18n } from "@/i18n";
import { ContextMenu, Icon, IconButton } from "@/ui";
import { newInstanceUrl, type InstanceOrigin } from "@/lib/routes";
import type { Instance } from "@/lib/types";
import { chooseInstance } from "@/store/current";
import { landscapeFor } from "@/store/look";
import "./home.css";

/** So viele weitere Instanzen stehen auf dem Start; alle zeigt die Bibliothek. */
const MAX_RECENT = 5;

function RecentItem({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const action = usePlayAction(instance);
  const menu = useInstanceMenu(instance);
  return (
    <ContextMenu items={menu}>
      <div className="mini">
        <button type="button" onClick={() => chooseInstance(instance.id)}>
          <Thumb landscape={landscapeFor(instance)} />
          <span><b>{instance.name}</b><InstanceState instance={instance} /></span>
        </button>
        {action.look === "idle" && (
          <IconButton
            className="go" icon="play" iconSize={22} label={t("home.playNamed", { name: instance.name })} disabled={action.disabled}
            onClick={() => {
              chooseInstance(instance.id);
              action.run();
            }}
          />
        )}
      </div>
    </ContextMenu>
  );
}

/** Die zuletzt gespielten anderen Instanzen und der Weg zu einer neuen. */
export function RecentList({ instances }: { instances: Instance[] }) {
  const { t } = useI18n();
  const shown = instances.slice(0, MAX_RECENT);
  useBackgroundUpdates(shown.filter((instance) => instance.mods.length > 0).map((instance) => instance.id));
  return (
    <aside className="recent" aria-label={t("home.others")}>
      {shown.map((instance) => <RecentItem key={instance.id} instance={instance} />)}
      <div className="mini"><Link to={newInstanceUrl()} state={{ from: "home" } satisfies InstanceOrigin}><i><Icon name="plus" size={24} /></i><span><b>{t("components.newInstance.title")}</b></span></Link></div>
    </aside>
  );
}
