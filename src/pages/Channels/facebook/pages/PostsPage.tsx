import { ExternalLink, Heart, MessageCircle, Newspaper, Share2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { WA_CARD, WhatsAppPageHeader, WhatsAppStateCard } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { FacebookNotice, FacebookPageSwitcher, formatDate, formatNumber, MUTED, Pager, RefreshButton } from "../settings/facebook-ui";
import { useMetaPageStore } from "../store/meta-page.store";
import type { TFacebookPost } from "../types/meta-page.type";
import { useActiveFacebookPage } from "../utils/pages";
import PostCommentsSheet from "./PostCommentsSheet";

// Settings › Facebook › Posts (pages_read_engagement): what the Page published lately, with
// reactions, comments and shares. "Comments" opens what people wrote (pages_read_user_content).

const toast = new ToastMessageService();

const PostsPage = () => {
  const accountId = useAuthStore((state) => state.accountId);
  const { posts, postsWarning, postsLoading, postsPage, postsTotalPages, fetchPosts } = useMetaPageStore((state) => state);
  const { activePage, activePageId } = useActiveFacebookPage();
  const [openPost, setOpenPost] = useState<TFacebookPost | null>(null);

  const load = useCallback(
    async (page = 1) => {
      if (!accountId) return;
      try {
        await fetchPosts(String(accountId), page);
      } catch (error) {
        toast.error((error as ApiError)?.message || "Couldn't load the Page's posts.");
      }
    },
    [accountId, fetchPosts],
  );

  useEffect(() => {
    void load(1);
  }, [load, activePageId]);

  return (
    <div className="w-full">
      <WhatsAppPageHeader
        eyebrow="Facebook"
        icon={Newspaper}
        title="Posts"
        description={`Recent posts on ${activePage?.name || "your Page"}, with how people reacted.`}
        actions={
          <>
            <FacebookPageSwitcher />
            <RefreshButton onClick={() => void load(postsPage)} loading={postsLoading} />
          </>
        }
      />

      <div className="space-y-4">
        {postsWarning && <FacebookNotice>{postsWarning}</FacebookNotice>}

        {postsLoading && posts.length === 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-72 rounded-2xl" />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <WhatsAppStateCard
            icon={Newspaper}
            title="No posts to show"
            description={postsWarning ? "Posts show here once Facebook allows Kyra to read them." : "When this Page publishes posts, they show up here."}
          />
        ) : (
          <ul className={cn("grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3", postsLoading && "opacity-60")}>
            {posts.map((post) => (
              <li key={post.id} className={cn(WA_CARD, "flex min-w-0 flex-col overflow-hidden")}>
                {post.picture ? (
                  <img src={post.picture} alt="" loading="lazy" className="h-44 w-full object-cover" />
                ) : (
                  <div className="grid h-28 place-items-center bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" aria-hidden>
                    <Newspaper className="size-6" />
                  </div>
                )}
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <p className="line-clamp-4 whitespace-pre-line text-sm leading-6 text-[var(--ky-text)]">{post.message || post.story || "Post without text"}</p>
                  <p className={cn("text-xs", MUTED)}>{formatDate(post.createdTime, true)}</p>
                  <div className={cn("mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-[var(--ky-border)] pt-3 text-xs", MUTED)}>
                    <span className="flex flex-wrap items-center gap-3 tabular-nums">
                      <span className="inline-flex items-center gap-1" title="Reactions">
                        <Heart className="size-3.5" aria-hidden /> {formatNumber(post.likes)}
                        <span className="sr-only">reactions</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setOpenPost(post)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md font-medium text-[var(--ky-primary-text)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                        aria-label={`${formatNumber(post.comments)} comments: open comments`}
                      >
                        <MessageCircle className="size-3.5" aria-hidden /> {formatNumber(post.comments)}
                        <span aria-hidden>Comments</span>
                      </button>
                      <span className="inline-flex items-center gap-1" title="Shares">
                        <Share2 className="size-3.5" aria-hidden /> {formatNumber(post.shares)}
                        <span className="sr-only">shares</span>
                      </span>
                    </span>
                    {post.permalink && (
                      <a
                        href={post.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md font-medium text-[var(--ky-primary-text)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                      >
                        Open <ExternalLink className="size-3.5" aria-hidden />
                        <span className="sr-only">post on Facebook (opens in a new tab)</span>
                      </a>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        <Pager label="Posts pages" page={postsPage} totalPages={postsTotalPages} loading={postsLoading} onPageChange={(page) => void load(page)} />
      </div>

      <PostCommentsSheet post={openPost} pageName={activePage?.name || "Your Page"} onClose={() => setOpenPost(null)} />
    </div>
  );
};

export default PostsPage;
