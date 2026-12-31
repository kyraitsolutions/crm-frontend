import { type ConnectionLineComponentProps, getBezierPath } from "reactflow";

/** The line while dragging a new connection: the same curve as a saved one, lighter, with a dot at the pointer. */
export default function CustomConnectionLine({ fromX, fromY, toX, toY, fromPosition, toPosition }: ConnectionLineComponentProps) {
  const [path] = getBezierPath({ sourceX: fromX, sourceY: fromY, targetX: toX, targetY: toY, sourcePosition: fromPosition, targetPosition: toPosition, curvature: 0.35 });
  return (
    <g>
      <path d={path} fill="none" stroke="var(--ky-brand-solid)" strokeWidth={2.25} strokeLinecap="round" strokeOpacity={0.6} />
      <circle cx={toX} cy={toY} r={5} fill="var(--ky-brand-solid)" stroke="var(--ky-bg-surface)" strokeWidth={2} />
    </g>
  );
}
