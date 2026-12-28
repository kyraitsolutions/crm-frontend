import { CornerDownRight, ExternalLink, Eye, EyeOff, MessageCircle, Send, ThumbsUp, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { KyraButton } from "@/components/kyra";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { alertManager } from "@/stores/alert.store";
import type { ApiError } from "@/types";

import { metaService } from "../services/meta.service";
import { FacebookNotice, formatDate, formatNumber, MUTED, PageAvatar, useCanManageFacebook } from "../settings/facebook-ui";
import type { TFacebookComment, TFacebookPost } from "../types/meta-page.type";

// Posts › Comments (pages_read_user_content): what people wrote on one post, newest first, with
// replies. People with Facebook edit can reply as the Page, hide spam or delete abusive comments
// (pages_manage_engagement); each action is started by a person here.

const toast = new ToastMessageService();

type TThread = { docs: TFacebookComment[]; after: string | null; loading: boolean };

function CommentItem({
  comment,
  pageName,
  canManage,
  onChanged,
  onRemoved,
  depth = 0,
}: {
  comment: TFacebookComment;
  pageName: string;
  canManage: boolean;
  onChanged: (comment: TFacebookComment) => void;
  onRemoved: (id: string) => void;
  depth?: number;
}) {
  const accountId = useAuthStore((state) => state.accountId);
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"reply" | "hide" | null>(null);
  const [thread, setThread] = useState<TThread | null>(null);
  const name = comment.fromPage ? pageName : comment.author?.name || "Facebook user";

  const loadReplies = useCallback(
    async (after?: string | null) => {
      if (!accountId) return;
      setThread((prev) => ({ docs: prev?.docs ?? [], after: prev?.after ?? null, loading: true }));
      try {
        const list = await metaService.getComments(String(accountId), { commentId: comment.id }, after);
        setThread((prev) => ({ docs: after ? [...(prev?.docs ?? []), ...list.docs] : list.docs, after: list.after, loading: false }));
      } catch (error) {
        setThread((prev) => (prev ? { ...prev, loading: false } : null));
        toast.error((error as ApiError)?.message || "Couldn't load the replies.");
      }
    },
    [accountId, comment.id],
  );

  const sendReply = async () => {
    const message = text.trim();
    if (!message || !accountId) return;
    setBusy("reply");
    try {
      await metaService.replyToComment(String(accountId), comment.id, message);
      toast.success("Reply posted on Facebook");
      setText("");
      setReplying(false);
      onChanged({ ...comment, replies: comment.replies + 1 });
      await loadReplies();
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't post the reply.");
    } finally {
      setBusy(null);
    }
  };

  const toggleHidden = async () => {
    if (!accountId) return;
    setBusy("hide");
    try {
      await metaService.setCommentHidden(String(accountId), comment.id, !comment.isHidden);
      onChanged({ ...comment, isHidden: !comment.isHidden });
      toast.success(comment.isHidden ? "Comment shown again" : "Comment hidden. Only its writer and their friends see it now");
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't change this comment.");
    } finally {
      setBusy(null);
    }
  };

  const remove = () =>
    alertManager.show({
      type: "warning",
      title: "Delete this comment?",
      message: `“${comment.message.slice(0, 120)}${comment.message.length > 120 ? "…" : ""}” will be removed from Facebook for everyone. This can't be undone. To keep it for its writer only, hide it instead.`,
      confirmText: "Delete comment",
      cancelText: "Cancel",
      onConfirm: async () => {
        if (!accountId) return;
        try {
          await metaService.deleteComment(String(accountId), comment.id);
          onRemoved(comment.id);
          toast.success("Comment deleted from Facebook");
        } catch (error) {
          toast.error((error as ApiError)?.message || "Couldn't delete the comment.");
        }
      },
    });

  return (
    <li className={cn("min-w-0", depth > 0 && "border-l-2 border-[var(--ky-border)] pl-4")}>
      <div className={cn("flex gap-3", comment.isHidden && "opacity-60")}>
        <PageAvatar src={comment.author?.picture} name={name} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="rounded-2xl bg-[var(--ky-bg-surface-sunken)] px-4 py-3">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-semibold text-[var(--ky-text)]">
              {name}
              {comment.fromPage && (
                <span className="rounded-full bg-[var(--ky-primary-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ky-primary-text)]">Your Page</span>
              )}
              {comment.isHidden && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ky-bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--ky-text-secondary)]">
                  <EyeOff className="size-3" aria-hidden /> Hidden
                </span>
              )}
            </p>
            {comment.message ? (
              <p className="mt-1 text-sm leading-6 break-words whitespace-pre-wrap text-[var(--ky-text)]">{comment.message}</p>
            ) : (
              <p className={cn("mt-1 text-sm italic", MUTED)}>{comment.attachment ? "Sent a picture or sticker" : "No text"}</p>
            )}
            {comment.attachment?.image && <img src={comment.attachment.image} alt="" loading="lazy" className="mt-2 max-h-40 rounded-lg object-cover" />}
          </div>

          <div className={cn("mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs", MUTED)}>
            <span>{formatDate(comment.createdTime, true)}</span>
            {comment.likes > 0 && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <ThumbsUp className="size-3" aria-hidden /> {formatNumber(comment.likes)}
              </span>
            )}
            {canManage && comment.canReply && depth === 0 && (
              <button type="button" className="cursor-pointer font-medium hover:text-[var(--ky-text)]" onClick={() => setReplying((open) => !open)}>
                Reply
              </button>
            )}
            {canManage && comment.canHide && !comment.fromPage && (
              <button
                type="button"
                disabled={busy === "hide"}
                className="inline-flex cursor-pointer items-center gap-1 font-medium hover:text-[var(--ky-text)] disabled:opacity-50"
                onClick={() => void toggleHidden()}
              >
                {comment.isHidden ? <Eye className="size-3" aria-hidden /> : <EyeOff className="size-3" aria-hidden />}
                {comment.isHidden ? "Show" : "Hide"}
              </button>
            )}
            {canManage && comment.canRemove && (
              <button type="button" className="inline-flex cursor-pointer items-center gap-1 font-medium text-[var(--ky-danger)] hover:underline" onClick={remove}>
                <Trash2 className="size-3" aria-hidden /> Delete
              </button>
            )}
            {comment.permalink && (
              <a href={comment.permalink} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-medium hover:text-[var(--ky-text)]">
                <ExternalLink className="size-3" aria-hidden /> Facebook
              </a>
            )}
          </div>

          {replying && (
            <form
              className="mt-3 space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                void sendReply();
              }}
            >
              <Textarea
                className="input-field min-h-20 resize-none"
                placeholder={`Reply as ${pageName}`}
                aria-label={`Reply to ${name}`}
                maxLength={8000}
                value={text}
                onChange={(event) => setText(event.target.value)}
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <KyraButton type="button" variant="ghost" size="sm" onClick={() => setReplying(false)}>
                  Cancel
                </KyraButton>
                <KyraButton type="submit" size="sm" disabled={!text.trim()} loading={busy === "reply"} loadingText="Posting…">
                  <Send aria-hidden />
                  Post reply
                </KyraButton>
              </div>
            </form>
          )}

          {depth === 0 && comment.replies > 0 && !thread && (
            <button
              type="button"
              className="mt-2 inline-flex cursor-pointer items-center gap-1.5 px-1 text-xs font-medium text-[var(--ky-primary-text)] hover:underline"
              onClick={() => void loadReplies()}
            >
              <CornerDownRight className="size-3.5" aria-hidden />
              View {comment.replies} {comment.replies === 1 ? "reply" : "replies"}
            </button>
          )}
          {thread && (
            <ul className="mt-3 space-y-3" aria-label={`Replies to ${name}`}>
              {thread.docs.map((reply) => (
                <CommentItem
                  key={reply.id}
                  comment={reply}
                  pageName={pageName}
                  canManage={canManage}
                  depth={1}
                  onChanged={(next) => setThread((prev) => prev && { ...prev, docs: prev.docs.map((item) => (item.id === next.id ? next : item)) })}
                  onRemoved={(id) => setThread((prev) => prev && { ...prev, docs: prev.docs.filter((item) => item.id !== id) })}
                />
              ))}
              {thread.loading && <Skeleton className="h-14 rounded-2xl" />}
              {thread.after && !thread.loading && (
                <button type="button" className="cursor-pointer text-xs font-medium text-[var(--ky-primary-text)] hover:underline" onClick={() => void loadReplies(thread.after)}>
                  More replies
                </button>
              )}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
}

const PostCommentsSheet = ({ post, pageName, onClose }: { post: TFacebookPost | null; pageName: string; onClose: () => void }) => {
  const accountId = useAuthStore((state) => state.accountId);
  const canManage = useCanManageFacebook();
  const [comments, setComments] = useState<TFacebookComment[] | null>(null);
  const [after, setAfter] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [warning, setWarning] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const postId = post?.id;

  const load = useCallback(
    async (cursor?: string | null) => {
      if (!accountId || !postId) return;
      if (cursor) setLoadingMore(true);
      try {
        const list = await metaService.getComments(String(accountId), { postId }, cursor);
        setComments((prev) => (cursor ? [...(prev ?? []), ...list.docs] : list.docs));
        setAfter(list.after);
        setTotal(list.total);
        setWarning(list.warning);
      } catch (error) {
        setComments((prev) => prev ?? []);
        setWarning((error as ApiError)?.message || "Couldn't load the comments.");
      } finally {
        setLoadingMore(false);
      }
    },
    [accountId, postId],
  );

  useEffect(() => {
    setComments(null);
    setAfter(null);
    setWarning(null);
    if (postId) void load();
  }, [postId, load]);

  return (
    <Sheet open={Boolean(post)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-[min(640px,94vw)]">
        {post && (
          <>
            <div className="border-b border-[var(--ky-border)] px-6 py-5 pr-14">
              <p className={cn("flex items-center gap-2 text-xs", MUTED)}>
                <MessageCircle className="size-3.5" aria-hidden /> Comments
              </p>
              <SheetTitle className="mt-1 line-clamp-2 text-base font-semibold text-[var(--ky-text)]">
                {post.message || post.story || "Post without text"}
              </SheetTitle>
              <SheetDescription className={cn("mt-1 text-xs", MUTED)}>
                {formatDate(post.createdTime, true)} · {formatNumber(post.likes)} reactions · {formatNumber(post.comments)} comments ·{" "}
                {formatNumber(post.shares)} shares
              </SheetDescription>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              {warning && (
                <div className="mb-4">
                  <FacebookNotice>{warning}</FacebookNotice>
                </div>
              )}
              {!canManage && (
                <p className={cn("mb-4 text-xs", MUTED)}>You can read comments. Replying, hiding and deleting need the Facebook edit permission.</p>
              )}
              {comments === null ? (
                <div className="space-y-4" aria-hidden>
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-20 rounded-2xl" />
                  ))}
                </div>
              ) : comments.length === 0 ? (
                !warning && (
                  <div className="grid place-items-center py-12 text-center">
                    <MessageCircle className={cn("size-6", MUTED)} aria-hidden />
                    <p className="mt-2 text-sm font-medium text-[var(--ky-text)]">No comments yet</p>
                    <p className={cn("mt-1 text-xs", MUTED)}>When people comment on this post, they show up here.</p>
                  </div>
                )
              ) : (
                <>
                  <p className={cn("mb-4 text-xs", MUTED)}>
                    {formatNumber(total || comments.length)} {total === 1 ? "comment" : "comments"}, newest first
                  </p>
                  <ul className="space-y-5" aria-label="Comments">
                    {comments.map((comment) => (
                      <CommentItem
                        key={comment.id}
                        comment={comment}
                        pageName={pageName}
                        canManage={canManage}
                        onChanged={(next) => setComments((prev) => prev?.map((item) => (item.id === next.id ? next : item)) ?? prev)}
                        onRemoved={(id) => {
                          setComments((prev) => prev?.filter((item) => item.id !== id) ?? prev);
                          setTotal((count) => Math.max(0, count - 1));
                        }}
                      />
                    ))}
                  </ul>
                  {after && (
                    <div className="mt-5 flex justify-center">
                      <KyraButton variant="secondary" size="sm" loading={loadingMore} loadingText="Loading…" onClick={() => void load(after)}>
                        More comments
                      </KyraButton>
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default PostCommentsSheet;
