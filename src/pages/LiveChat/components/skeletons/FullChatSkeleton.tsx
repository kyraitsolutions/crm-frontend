/** First load of the inbox: list (and an empty chat area from tablet width up). */
export const FullChatSkeleton = () => {
  const bar = "rounded-lg bg-[var(--ky-bg-surface-sunken)]";
  return (
    <div aria-busy="true" aria-label="Loading inbox" className="@container/inbox h-full overflow-hidden bg-[var(--ky-bg-surface)]">
      <div className="grid h-full grid-cols-1 @2xl/inbox:grid-cols-[300px_minmax(0,1fr)] @5xl/inbox:grid-cols-[340px_minmax(0,1fr)]">
        <div className="animate-pulse space-y-4 border-r border-[var(--ky-border)] p-4">
          <div className={`h-6 w-24 ${bar}`} />
          <div className={`h-10 ${bar}`} />
          <div className={`h-8 ${bar}`} />
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className={`size-10 shrink-0 rounded-xl ${bar}`} />
              <div className="flex-1 space-y-2">
                <div className={`h-3 w-1/2 ${bar}`} />
                <div className={`h-3 w-4/5 ${bar}`} />
              </div>
            </div>
          ))}
        </div>
        <div className="hidden animate-pulse flex-col gap-4 bg-[var(--ky-chat-bg)] p-4 @2xl/inbox:flex">
          <div className={`h-12 ${bar}`} />
          <div className="flex-1" />
          <div className={`h-24 ${bar}`} />
        </div>
      </div>
    </div>
  );
};
