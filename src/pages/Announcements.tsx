import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Screen } from "@/app/Screen";
import { Description } from "@/components/Description";
import { ErrorBox } from "@/components/ErrorBox";
import { useStepKeys } from "@/components/useStepKeys";
import { useAnnouncements } from "@/hooks/useAnnouncements";
import { useOnline } from "@/hooks/useOnline";
import { useI18n } from "@/i18n";
import { Button, Column, Empty, Icon, IconButton, Note, Sheet, SheetScroll, Skel, toastUndo } from "@/ui";
import { ANNOUNCEMENTS_URL, type Announcement } from "@/lib/announcements";
import { errorMessage } from "@/lib/errors";
import { openPage } from "@/lib/links";
import { useAnnouncementReadStore } from "@/store/announcementRead";
import "./announcements.css";

/** So lange auf einem Beitrag, und er gilt als gelesen. */
const READ_AFTER_MS = 1500;
/** Wer den Launcher macht: Nur Beiträge anderer nennen ihren Autor. */
const MAINTAINER = "jonax1337";
const STEP_KEYS = { ArrowDown: 1, ArrowUp: -1 } as const;
const SKELETON_POSTS = [0, 1, 2, 3];

type Feed = ReturnType<typeof useAnnouncements>;

/** Verschiebt ein neuer Beitrag die Seiten, steht ein alter zweimal darin: Es zählt der erste. */
function uniqueAnnouncements(pages: Announcement[][]): Announcement[] {
  const seen = new Set<string>();
  return pages.flat().filter((post) => {
    if (seen.has(post.id)) return false;
    seen.add(post.id);
    return true;
  });
}

/** „28. Dezember“; das Jahr steht nur dabei, wenn es nicht das laufende ist. */
function postDate(published: string, language: string) {
  const date = new Date(published);
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : "numeric";
  return new Intl.DateTimeFormat(language, { day: "numeric", month: "long", year }).format(date);
}

/** Liest den Beitrag, sobald er eine Weile offen ist; gibt zurück, wie man das abbricht. */
function useReadAfterMoment(id: string | undefined) {
  const markRead = useAnnouncementReadStore((state) => state.markRead);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!id) return;
    timer.current = setTimeout(() => markRead(id), READ_AFTER_MS);
    return () => clearTimeout(timer.current);
  }, [id, markRead]);
  return () => clearTimeout(timer.current);
}

export function AnnouncementsPage() {
  const { t } = useI18n();
  const feed = useAnnouncements();
  const online = useOnline();
  const [params, setParams] = useSearchParams();
  const posts = uniqueAnnouncements(feed.data?.pages ?? []);
  const open = posts.find((post) => post.id === params.get("post")) ?? posts[0];
  const keepUnread = useReadAfterMoment(open?.id);
  const show = (id: string) => setParams({ post: id }, { replace: true });

  /** Offline scheiterte die Abfrage nur; das steht hier schon fest und lässt sich gleich sagen. */
  async function refresh() {
    if (!online) return void toast(t("news.stillOffline"));
    const known = new Set(posts.map((post) => post.id));
    const { data, isError } = await feed.refetch();
    if (!isError && uniqueAnnouncements(data?.pages ?? []).every((post) => known.has(post.id))) toast(t("news.nothingNew"));
  }

  if (!feed.data && !online) return <Offline onRetry={() => void refresh()} />;
  if (!feed.data && feed.isError)
    return (
      <FullSheet>
        <ErrorBox title={t("pages.announcements.loadError")} error={feed.error} onRetry={() => void refresh()} />
      </FullSheet>
    );
  if (feed.data && !posts.length)
    return (
      <FullSheet>
        <Empty title={t("pages.announcements.emptyTitle")} action={<Button icon="link" onClick={() => openPage(ANNOUNCEMENTS_URL)}>{t("pages.announcements.category")}</Button>}>
          {t("pages.announcements.emptyBody")}
        </Empty>
      </FullSheet>
    );

  return (
    <Screen layout="wide">
      <p role="status" className="sr">
        {feed.isPending ? t("pages.announcements.loading") : feed.isRefetching && !feed.isFetchingNextPage ? t("pages.announcements.refreshing") : ""}
      </p>
      <NewsColumn feed={feed} posts={posts} openId={open?.id} onShow={show} onRefresh={() => void refresh()} onMarkAll={keepUnread} />
      <Sheet>
        {feed.isError && !feed.isFetchNextPageError && (
          <Note tone="bad" role="alert" actions={<Button icon="refresh" disabled={feed.isFetching} onClick={() => void refresh()}>{t("common.retry")}</Button>}>
            <b>{t("pages.announcements.refreshError")}</b> {errorMessage(feed.error)}
          </Note>
        )}
        <SheetScroll key={open?.id} className="news-article-scroll">
          {open ? <Article post={open} onToggleRead={keepUnread} /> : <ArticleSkeleton />}
        </SheetScroll>
      </Sheet>
    </Screen>
  );
}

/** Ohne Beiträge gibt es nichts auszuwählen: eine Fläche über die ganze Breite. */
function FullSheet({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <Screen layout="none">
      <h1 className="sr">{t("ui.nav.announcements")}</h1>
      <Sheet className="news-full">
        <SheetScroll>{children}</SheetScroll>
      </Sheet>
    </Screen>
  );
}

function Offline({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <FullSheet>
      <div className="empty">
        <Icon name="offline" size={32} />
        <h2>{t("news.offlineTitle")}</h2>
        <p>{t("news.offlineText")}</p>
        <Button look="strong" onClick={onRetry}>{t("common.retry")}</Button>
      </div>
    </FullSheet>
  );
}

/** Werkzeuge und die Beiträge; ↑ und ↓ blättern durch sie. */
function NewsColumn({ feed, posts, openId, onShow, onRefresh, onMarkAll }: {
  feed: Feed; posts: Announcement[]; openId: string | undefined; onShow: (id: string) => void; onRefresh: () => void; onMarkAll: () => void;
}) {
  const { t } = useI18n();
  const readIds = useAnnouncementReadStore((state) => state.readIds);
  const markAllRead = useAnnouncementReadStore((state) => state.markAllRead);
  const markUnread = useAnnouncementReadStore((state) => state.markUnread);
  const list = useRef<HTMLElement>(null);
  const unread = posts.filter((post) => !readIds.includes(post.id)).map((post) => post.id);

  useStepKeys(STEP_KEYS, (by) => {
    const index = posts.findIndex((post) => post.id === openId) + by;
    if (!posts[index]) return false;
    onShow(posts[index].id);
    list.current?.querySelectorAll<HTMLElement>("[data-post]")[index]?.focus();
    return true;
  }, ".news-article-scroll");

  function readAll() {
    onMarkAll();
    markAllRead(unread);
    toastUndo(t("news.allRead"), () => unread.forEach(markUnread));
  }

  return (
    <Column className="news-column">
      <div className="news-tools">
        <Button icon="check" disabled={!unread.length} onClick={readAll}>{t("news.markAllRead")}</Button>
        <IconButton icon="refresh" look="plain" label={t("ui.context.refresh")} disabled={feed.isFetching} onClick={onRefresh} />
      </div>
      <nav ref={list} aria-label={t("news.posts")}>
        {feed.isPending && SKELETON_POSTS.map((i) => <Skel key={i} className="mb-2 ml-3.5 h-[52px]" />)}
        {posts.map((post) => (
          <PostButton key={post.id} post={post} open={post.id === openId} unread={!readIds.includes(post.id)} onShow={onShow} />
        ))}
        <OlderPosts feed={feed} />
        <button type="button" className="news-row" onClick={() => openPage(ANNOUNCEMENTS_URL)}><Icon name="link" />{t("pages.announcements.category")}</button>
      </nav>
    </Column>
  );
}

function PostButton({ post, open, unread, onShow }: { post: Announcement; open: boolean; unread: boolean; onShow: (id: string) => void }) {
  const { t, resolved } = useI18n();
  return (
    <button type="button" data-post="" data-unread={unread ? "" : undefined} aria-current={open ? "page" : undefined} onClick={() => onShow(post.id)}>
      <span className="min-w-0">
        <b>{post.title}</b>
        <small>
          <time dateTime={post.published}>{postDate(post.published, resolved)}</time>
          {unread && <em>{t("pages.announcements.unread")}</em>}
        </small>
      </span>
    </button>
  );
}

/** Nachladen am Ende der Liste; ging es schief, ist derselbe Knopf der nächste Versuch. */
function OlderPosts({ feed }: { feed: Feed }) {
  const { t } = useI18n();
  if (!feed.hasNextPage) return null;
  const label = feed.isFetchingNextPage ? "pages.announcements.loadingMore" : feed.isFetchNextPageError ? "common.retry" : "news.olderPosts";
  return (
    <>
      {feed.isFetchNextPageError && (
        <p role="alert" className="error news-more-error">
          <Icon name="error" size={16} />{t("pages.announcements.moreError")}
        </p>
      )}
      <button type="button" className="news-row" disabled={feed.isFetching} onClick={() => void feed.fetchNextPage()}>{t(label)}</button>
    </>
  );
}

function ArticleSkeleton() {
  return (
    <div className="news-article" aria-busy>
      <Skel className="mb-5 h-10 w-3/4" />
      <Skel className="mb-3 h-5 w-full" />
      <Skel className="mb-3 h-5 w-11/12" />
      <Skel className="h-5 w-2/3" />
    </div>
  );
}

function Article({ post, onToggleRead }: { post: Announcement; onToggleRead: () => void }) {
  const { t } = useI18n();
  const isRead = useAnnouncementReadStore((state) => state.readIds.includes(post.id));
  const markRead = useAnnouncementReadStore((state) => state.markRead);
  const markUnread = useAnnouncementReadStore((state) => state.markUnread);

  function toggleRead() {
    onToggleRead();
    (isRead ? markUnread : markRead)(post.id);
  }

  return (
    <article className="news-article">
      <h1>{post.title}</h1>
      {post.author !== MAINTAINER && <p className="sub">{t("news.guestPost", { author: post.author })}</p>}
      <Description body={post.body} format="html" className="prose" />
      <footer>
        <Button icon="link" onClick={() => openPage(post.url)}>{t("news.discuss")}</Button>
        <Button look="bare" onClick={toggleRead}>{t(isRead ? "pages.announcements.markUnread" : "pages.announcements.markRead")}</Button>
      </footer>
    </article>
  );
}
