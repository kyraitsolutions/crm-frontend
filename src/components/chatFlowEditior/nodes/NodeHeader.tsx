import { cn } from "@/lib/utils";
import { alertManager } from "@/stores/alert.store";
import { Copy, Trash2 } from "lucide-react";
import type { MouseEvent } from "react";
import { useNodeId, useReactFlow } from "reactflow";

type TNodeHeaderProps = {
  title: string;
  /** One line under the title: what the step does ("Ask and save the answer"). */
  subtitle?: string;
  icon?: React.ReactNode;
  /** The block's colour, a bg-* class: it fills the round icon. */
  className?: string;
};

// Block header in the website's flow style: a round coloured icon, the title and a short line,
// on the white card, with copy and delete on the right.
const NodeHeader = ({ title, subtitle, icon, className }: TNodeHeaderProps) => {
  const nodeId = useNodeId();
  const { getNode, getNodes, setNodes, setEdges } = useReactFlow();

  const stopCanvasEvent = (event: MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
  };

  const copyNode = (event: MouseEvent) => {
    stopCanvasEvent(event);
    if (!nodeId) return;

    const source = getNode(nodeId);
    if (!source) return;

    // The copy starts unselected and not mid-drag.
    const { position, data, ...rest } = source;
    delete rest.selected;
    delete rest.dragging;
    const nodes = getNodes();
    let x = position.x + 48;
    let y = position.y + 48;

    for (let step = 0; step < 12; step += 1) {
      const blocked = nodes.some(
        (item) =>
          Math.abs(item.position.x - x) < 24 &&
          Math.abs(item.position.y - y) < 24,
      );
      if (!blocked) break;
      x += 48;
      y += 48;
    }

    const copy = {
      ...rest,
      id: crypto.randomUUID(),
      position: { x, y },
      selected: true,
      dragging: false,
      data: structuredClone(data),
    };
    delete (copy as { positionAbsolute?: unknown }).positionAbsolute;

    setNodes((current) => [
      ...current.map((node) => ({ ...node, selected: false })),
      copy,
    ]);
  };

  const askDelete = (event: MouseEvent) => {
    stopCanvasEvent(event);
    if (!nodeId) return;

    alertManager.show({
      type: "warning",
      title: "Delete node",
      message: `Delete this ${title} node? Connections to it will be removed.`,
      confirmText: "Delete",
      cancelText: "Cancel",
      onConfirm: () => {
        setNodes((current) => current.filter((node) => node.id !== nodeId));
        setEdges((current) =>
          current.filter(
            (edge) => edge.source !== nodeId && edge.target !== nodeId,
          ),
        );
      },
    });
  };

  return (
    <div className="flex items-center gap-3 px-4 pb-2 pt-4 text-[var(--ky-text)]">
      <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full text-white shadow-[0_4px_10px_-4px_currentColor] [&_svg]:size-[18px] [&_svg]:text-white", className)}>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-[15px] font-semibold leading-5">{title}</h2>
        {subtitle && <p className="truncate text-xs leading-4 text-[var(--ky-text-secondary)]">{subtitle}</p>}
      </div>
      <div className="nodrag nopan ml-auto flex shrink-0 items-center gap-1">
        <button
          type="button"
          aria-label={`Copy ${title}`}
          title="Copy"
          onMouseDown={stopCanvasEvent}
          onClick={copyNode}
          className="inline-flex size-7 items-center justify-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
        >
          <Copy size={14} />
        </button>
        <button
          type="button"
          aria-label={`Delete ${title}`}
          title="Delete"
          onMouseDown={stopCanvasEvent}
          onClick={askDelete}
          className="inline-flex size-7 items-center justify-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
};

export default NodeHeader;
