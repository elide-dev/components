import { useId, useState } from "react";
import { control, linkStyle, panel } from "../lib/explorer";
import { statusText, type RunLabels, type RunStep } from "../lib/run";
import { cn } from "../lib/utils";

export interface WorkflowNode {
  step: RunStep;
  /** Stable zero-based grid coordinates, independent of capture order and status. */
  column: number;
  row: number;
}

type Relation = "dependency" | "handoff" | "flow";

export interface WorkflowEdge {
  id: string;
  from: string;
  to: string;
  relation: Relation;
  /** Producer-supplied measurement including its unit. Only displayed on observed flow. */
  rate?: string;
}

export interface WorkflowEvent {
  id: string;
  edgeId: string;
  text: string;
}

export interface WorkflowDiagramProps {
  nodes: readonly WorkflowNode[];
  edges: readonly WorkflowEdge[];
  events: readonly WorkflowEvent[];
  labels: Record<Relation | "events" | "path" | "empty" | "steps", string> & { status: RunLabels };
  className?: string;
}

const relations = ["dependency", "handoff", "flow"] as const;
const dash = { dependency: "none", handoff: "7 4", flow: "2 3" };

function blockers(nodes: readonly WorkflowNode[]) {
  const ids = new Set<string>();
  for (const { step } of nodes) {
    if (step.blockedBy) {
      ids.add(step.id);
      ids.add(step.blockedBy);
    }
  }
  return ids;
}

function Diagram({ nodes, edges, labels, selected, path, select }: Pick<WorkflowDiagramProps, "nodes" | "edges" | "labels"> & {
  selected: string;
  path: ReadonlySet<string>;
  select: (id: string) => void;
}) {
  const arrow = useId();
  const byId = new Map(nodes.map(node => [node.step.id, node]));
  const width = (Math.max(...nodes.map(node => node.column)) + 1) * 160;
  const height = (Math.max(...nodes.map(node => node.row)) + 1) * 80;
  return (
    <div className="hidden overflow-x-auto @xl:block" dir="ltr">
      <div className="relative" style={{ height, minWidth: width * 0.88 }}>
        <svg aria-hidden className="absolute inset-0 size-full text-muted-foreground" viewBox={"0 0 " + width + " " + height} preserveAspectRatio="none">
          <defs>
            <marker id={arrow} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
              <path d="M0 0 L6 3 L0 6 Z" fill="currentColor" />
            </marker>
          </defs>
          {edges.map(edge => {
            const a = byId.get(edge.from);
            const b = byId.get(edge.to);
            if (!a || !b) return null;
            const direction = Math.sign(b.column - a.column);
            const dy = direction ? 0 : Math.sign(b.row - a.row) * 30;
            const x = a.column * 160 + 80 + direction * 58;
            const y = a.row * 80 + 40 + dy;
            const end = b.column * 160 + 80 - direction * 58;
            const bottom = b.row * 80 + 40 - dy;
            const mid = (x + end) / 2;
            const active = path.has(edge.to) && b.step.blockedBy === edge.from;
            return <path key={edge.id} d={`M${x} ${y} C${mid} ${y} ${mid} ${bottom} ${end} ${bottom}`}
              fill="none" stroke="currentColor" strokeDasharray={dash[edge.relation]} strokeWidth={active ? 2.5 : 1.5}
              className={active ? "text-danger-emphasis" : undefined} markerEnd={"url(#" + arrow + ")"} />;
          })}
        </svg>
        {nodes.map(({ step, column, row }) => (
          <button key={step.id} type="button" aria-pressed={selected === step.id} onClick={() => select(step.id)}
            className={cn("absolute grid h-[60px] cursor-pointer content-center gap-1 rounded-lg border border-border bg-card px-1 hover:bg-muted aria-pressed:bg-info-soft aria-pressed:ring-2 aria-pressed:ring-foreground",
              path.has(step.id) && "border-2 border-danger-emphasis")}
            style={{ top: row * 80 + 10, left: (column * 160 + 22) / width * 100 + "%", width: 116 / width * 100 + "%" }}>
            <strong className="truncate">{step.label}</strong>
            <span className={cn("truncate", statusText[step.status])}>{labels.status[step.status]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** A static directed graph and an ordered, keyboard-operable view of the same recording. */
export function WorkflowDiagram({ nodes, edges, events, labels, className }: WorkflowDiagramProps) {
  const [selection, select] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  const selected = selection ?? nodes.find(node => node.step.status === "failed")?.step.id ?? nodes[0]?.step.id;
  const path = blockers(nodes);
  const names = new Map(nodes.map(({ step }) => [step.id, step.label]));
  const records = new Map<string, WorkflowEvent[]>();
  for (const event of events) {
    const group = records.get(event.edgeId) ?? [];
    group.push(event);
    records.set(event.edgeId, group);
  }
  const known = new Set(edges.map(edge => edge.id));
  const unlinked = events.filter(event => !known.has(event.edgeId));
  if (!nodes.length) return <p role="status">{labels.empty}</p>;

  return (
    <div className={cn("@container grid min-w-0 grid-cols-1 gap-3 text-xs wrap-anywhere", className)}>
      <div className="flex flex-wrap items-center gap-3">
        {relations.map(kind => <span key={kind} className="flex items-center gap-1">
          <svg aria-hidden width="24" height="10"><path d="M0 5H20" stroke="currentColor" strokeWidth="2" strokeDasharray={dash[kind]} />
            <path d="M17 1L23 5L17 9Z" fill="currentColor" /></svg>{labels[kind]}
        </span>)}
        <button type="button" className={cn(control, "ms-auto")} disabled={!path.size}
          aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>{labels.path}</button>
      </div>
      <Diagram nodes={nodes} edges={edges} labels={labels} selected={selected} path={expanded ? path : new Set()} select={select} />
      <ol aria-label={labels.steps} className="divide-y divide-border">
        {nodes.map(({ step }) => {
          const open = selected === step.id || (expanded && path.has(step.id));
          return <li key={step.id}>
            <button type="button" aria-pressed={selected === step.id} aria-expanded={step.attempts.length ? open : undefined} onClick={() => select(step.id)}
              className="flex min-h-10 w-full cursor-pointer flex-wrap items-center justify-between gap-1 rounded-md px-2 text-start hover:bg-muted aria-pressed:bg-info-soft">
              <strong>{step.label}</strong>
              {step.blockedBy && <span>{labels.status.blockedBy} · {names.get(step.blockedBy) ?? step.blockedBy}</span>}
              <strong className={statusText[step.status]}>{labels.status[step.status]}</strong>
            </button>
            {open && step.attempts.map(attempt => <div key={attempt.id} className="flex flex-wrap gap-x-3 px-2 py-2">
              <span>{attempt.label} · {labels.status[attempt.status]}</span>
              {attempt.detail && <span>{attempt.detail}</span>}
              {attempt.link && <a className={linkStyle} href={attempt.link.href}>{attempt.link.label}</a>}
            </div>)}
          </li>;
        })}
      </ol>
      <div className={cn(panel, "gap-1 text-xs")}>
        <strong>{labels.events} · {events.length}</strong>
        {edges.map(edge => {
          const entries = records.get(edge.id) ?? [];
          return <details key={edge.id}>
            <summary className="cursor-pointer py-2">
              <bdi>{names.get(edge.from) ?? edge.from} → {names.get(edge.to) ?? edge.to}</bdi> · {labels[edge.relation]} ({entries.length})
              {edge.relation === "flow" && edge.rate && <strong> · {edge.rate}</strong>}
            </summary>
            {entries.map(entry => <p key={entry.id} className="py-1 ps-3">{entry.text}</p>)}
          </details>;
        })}
        {unlinked.map(event => <p key={event.id}>{labels.status.missing} · {event.edgeId} · {event.text}</p>)}
      </div>
    </div>
  );
}
