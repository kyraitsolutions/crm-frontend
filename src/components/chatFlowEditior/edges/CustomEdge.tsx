import { X } from "lucide-react";
import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from "reactflow";

// A connection between two steps: a smooth curve in the brand colour (the website's flow style),
// with a small remove button in the middle that shows on hover or when the line is selected.
export default function CustomEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected }: EdgeProps) {
  const [path, labelX, labelY] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, curvature: 0.35 });

  return (
    <>
      <BaseEdge id={id} path={path} interactionWidth={24} style={{ stroke: "var(--ky-brand-solid)", strokeWidth: selected ? 3 : 2.25, strokeLinecap: "round" }} />
      {data?.onDelete && (
        <EdgeLabelRenderer>
          <button
            type="button"
            aria-label="Remove this connection"
            title="Remove connection"
            onClick={() => data.onDelete(id)}
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
            className="kyra-edge-remove nodrag nopan absolute grid size-6 cursor-pointer place-items-center rounded-full border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text-secondary)] shadow-[var(--ky-shadow-xs)] transition hover:border-[var(--ky-danger)] hover:text-[var(--ky-danger)]"
            data-selected={selected || undefined}
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
