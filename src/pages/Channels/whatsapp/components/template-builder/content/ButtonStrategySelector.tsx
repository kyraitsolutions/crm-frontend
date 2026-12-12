// const BUTTON_STRATEGIES = [
//   "No Buttons",
//   "Quick Replies",
//   "Call To Action",
//   "Mixed Actions",
// ] as const;

export const ButtonStrategySelector = () => {
  // const { buttonStrategy, setButtonStrategy } = useTemplateStore();

  return (
    <div className="space-y-2 p-2">
      <div>
        <h4 className="text-sm font-medium">Button Type</h4>

        <p className="text-xs text-muted-foreground">
          Choose how users can interact with this template.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {/* {BUTTON_STRATEGIES.map((strategy) => (
          <Button
            key={strategy}
            type="button"
            onClick={() => setButtonStrategy(strategy)}
            className={cn(
              "border px-3 py-1.5! text-xs font-medium transition-all rounded-2xl",
              buttonStrategy === strategy
                ? "border-[var(--ky-brand-solid)] bg-[var(--ky-brand-solid)] text-white hover:bg-[var(--ky-primary-hover)]"
                : "border-[var(--ky-border)] text-[var(--ky-text)] hover:border-[var(--ky-primary-subtle-border)] hover:text-[var(--ky-primary-text)] bg-transparent!",
            )}
          >
            {strategy}
          </Button>
        ))} */}
      </div>
    </div>
  );
};
