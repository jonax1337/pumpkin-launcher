import { Fragment, useEffect, useState } from "react";
import { toast } from "sonner";
import { useOnline } from "@/hooks/useOnline";
import { useI18n } from "@/i18n";
import { Button, Dialog, DialogActions, DialogClose, Progress, Skel } from "@/ui";
import { formatClock } from "@/lib/format";
import { JAVA_EDITION_URL, openPage } from "@/lib/links";
import type { MsLoginStart } from "@/lib/types";
import { closeMsLogin, startMsLogin, useAccountUi, useMsLogin, type LoginState } from "@/store/accountUi";
import { useOfflineAllowed } from "@/store/offline";
import { ThenLine } from "./ThenLine";
import "./accounts.css";

/** Die Adresse, wie der Browser sie zeigt: ohne „https://“, „www.“ und ohne Query (die Anmelde-URL trägt PKCE-Parameter). */
const addressOf = (info: MsLoginStart) => info.verificationUri.replace(/^https?:\/\/(www\.)?/, "").replace(/[?#].*$/, "");


/** Welcher Ausweg nach einem Fehler hilft. Der Anmeldestore hält nur den übersetzten Text, daran wird der Fall erkannt. */
type Failure = "notOwned" | "codeExpired" | "other";

/** Fertig angemeldet ist nichts mehr zu entscheiden: Meldung statt eines weiteren Schritts. */
function useDoneToast(state: LoginState) {
  const { t } = useI18n();
  useEffect(() => {
    if (state.step !== "done") return;
    toast.success(t("components.account.loggedInAs", { name: state.name }), { id: "ms-login" });
    closeMsLogin();
  }, [state, t]);
}

/** Microsoft-Anmeldung: ein Dialog für Kontomenü, Einstellungen, ersten Start und „Spielen“ ohne Konto. */
export function MsLoginDialog() {
  const { t } = useI18n();
  const state = useMsLogin();
  const then = useAccountUi((s) => s.then);
  // Die Anmeldung, deren Code kopiert wurde bzw. für die „Browser öffnen“ gedrückt wurde; ein neuer Versuch beginnt wieder bei null.
  const [copied, setCopied] = useState<MsLoginStart | null>(null);
  const [opened, setOpened] = useState<MsLoginStart | null>(null);
  useDoneToast(state);

  const failure: Failure | null =
    state.step !== "error" ? null
      : state.key === "errors.app.auth.notOwned" ? "notOwned"
        : state.key === "errors.app.auth.codeExpired" ? "codeExpired"
          : "other";
  const title =
    failure === "notOwned" ? t("accounts.login.notOwnedTitle")
      : failure === "codeExpired" ? t("accounts.login.expiredTitle")
        : failure ? t("components.ms.loginFailed")
          : t("components.account.msLogin");

  function copy(info: MsLoginStart) {
    void navigator.clipboard.writeText(info.userCode).then(
      () => setCopied(info),
      () => toast.error(t("components.common.copyFailed")),
    );
  }

  function openBrowser(info: MsLoginStart) {
    if (info.mode === "device") {
      copy(info);
      setOpened(info);
    }
    openPage(info.verificationUri);
  }

  return (
    <Dialog
      open={state.step !== "idle" && state.step !== "done"}
      onOpenChange={(open) => !open && closeMsLogin()}
      title={title}
      // Im Browser-Verfahren stehen drei Knöpfe im Fuß.
      width={state.step === "code" && state.info.mode === "browser" ? 600 : 560}
      className="accounts-dialog"
      footer={
        failure ? <FailureActions failure={failure} />
          : state.step === "code" ? <CodeActions info={state.info} onOpen={() => openBrowser(state.info)} />
            : <DialogClose>{t("common.cancel")}</DialogClose>
      }
    >
      {then && <ThenLine label={then.label} />}
      {state.step === "starting" && <Starting />}
      {state.step === "code" && (
        <>
          {state.info.mode === "device" ? (
            <DeviceCode info={state.info} copied={copied === state.info} onCopy={() => copy(state.info)} />
          ) : (
            <>
              <p>{t("components.ms.browserOpened")}</p>
              <p>{t("components.ms.checkAddress")} <Address info={state.info} /></p>
            </>
          )}
          <Waiting info={state.info} opened={opened === state.info} />
          <p className="sub">{t("accounts.login.requirement")}</p>
        </>
      )}
      {state.step === "error" && failure && <FailureText failure={failure} message={state.message} />}
    </Dialog>
  );
}

/** Die Adresse zum Vergleichen; in einer schmalen Zeile bricht sie nur hinter einem Schrägstrich um. */
function Address({ info }: { info: MsLoginStart }) {
  return <b className="accounts-address">{addressOf(info).split(/(?<=\/)/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>)}</b>;
}

function Starting() {
  return (
    <div className="grid gap-3" aria-busy>
      <Skel className="h-5 w-4/5" />
      <Skel className="h-14 w-72" />
      <Skel className="h-4 w-3/5" />
    </div>
  );
}

function DeviceCode({ info, copied, onCopy }: { info: MsLoginStart; copied: boolean; onCopy: () => void }) {
  const { t, tAround } = useI18n();
  const [before, after] = tAround("accounts.login.enterCode", "address");
  return (
    <>
      <p>{before}<Address info={info} />{after}</p>
      <div className="accounts-code">
        <output aria-label={t("components.ms.codeSpaced", { code: info.userCode.split("").join(" ") })}>{info.userCode}</output>
        <Button icon={copied ? "check" : "copy"} onClick={onCopy}>{copied ? t("accounts.login.copied") : t("common.copy")}</Button>
      </div>
    </>
  );
}

/** Sekunden, die die Anmeldung noch gilt. Ist die Zeit um, meldet das Backend den Ablauf selbst. */
function useSecondsLeft(expiresIn: number) {
  const [deadline] = useState(() => Date.now() + expiresIn * 1000);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.min(expiresIn, Math.round((deadline - now) / 1000)));
}

/** Wartet auf die Anmeldung: was gerade gilt, die Restzeit und ihr Balken. */
function Waiting({ info, opened }: { info: MsLoginStart; opened: boolean }) {
  const { t } = useI18n();
  const left = useSecondsLeft(info.expiresIn);
  const online = useOnline();
  const device = info.mode === "device";
  const status = !online ? t("welcome.offlineSignIn") : !device ? t("accounts.login.waiting") : opened ? t("accounts.login.copiedWaiting") : t("accounts.login.notYet");
  return (
    <>
      <div className="accounts-wait">
        <span role="status">{status}</span>
        <time>{t(device ? "accounts.login.codeLeft" : "accounts.login.timeLeft", { time: formatClock(left * 1000) })}</time>
      </div>
      <Progress value={(left / info.expiresIn) * 100} label={t("components.ms.waiting")} />
    </>
  );
}

function CodeActions({ info, onOpen }: { info: MsLoginStart; onOpen: () => void }) {
  const { t } = useI18n();
  return (
    <>
      {info.mode === "browser" && (
        <Button look="bare" className="-ml-3.5 mr-auto" onClick={() => void startMsLogin("device")}>{t("components.ms.useCodeInstead")}</Button>
      )}
      {/* Ein Paar: Reicht die Zeile nicht für alle drei, bricht es zusammen um. */}
      <span className="flex gap-2">
        <DialogClose>{t("common.cancel")}</DialogClose>
        {/* Erscheint erst nach dem Laden; der Fokus soll dann hier stehen, nicht auf „Abbrechen“. */}
        <Button key="open" look="strong" autoFocus onClick={onOpen}>{t("accounts.login.openBrowser")}</Button>
      </span>
    </>
  );
}

function FailureText({ failure, message }: { failure: Failure; message: string }) {
  const { t } = useI18n();
  const offlineAllowed = useOfflineAllowed((s) => s.allowed);
  if (failure === "notOwned") return <p>{t("accounts.login.notOwnedText")}</p>;
  if (failure === "codeExpired") return <p>{t("accounts.login.expiredText")}</p>;
  return (
    <>
      <p role="alert">{message}</p>
      {offlineAllowed && <p className="sub">{t("components.ms.offlinePossible")}</p>}
    </>
  );
}

function FailureActions({ failure }: { failure: Failure }) {
  const { t } = useI18n();
  if (failure === "notOwned") {
    return (
      <>
        <DialogClose>{t("common.cancel")}</DialogClose>
        <Button onClick={() => openPage(JAVA_EDITION_URL)}>{t("accounts.login.buy")}</Button>
        <Button look="strong" autoFocus onClick={() => void startMsLogin()}>{t("accounts.login.otherAccount")}</Button>
      </>
    );
  }
  const expired = failure === "codeExpired";
  return (
    <DialogActions
      confirm={t(expired ? "accounts.login.newCode" : "common.retry")}
      onConfirm={() => void startMsLogin(expired ? "device" : undefined)}
    />
  );
}
