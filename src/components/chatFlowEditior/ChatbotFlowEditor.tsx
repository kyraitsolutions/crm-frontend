import { ArrowLeft, Check, FilePen, Pencil, Plus, Rocket, Sparkles, Workflow } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import ReactFlow, { addEdge, Background, Controls, MiniMap, ReactFlowProvider, useEdgesState, useNodesState, type Connection, type EdgeChange, type NodeChange, type NodeMouseHandler, type ReactFlowInstance } from "reactflow";
import "reactflow/dist/style.css";
import "./flow-editor.css";

import { KyraButton } from "@/components/kyra";
import { CHATFLOW_PATHS } from "@/constants/routes/chat-flow.path";
import { cn } from "@/lib/utils";
import { chatflowService } from "@/pages/ChatFlows/services/chatflow.service";
import type { TChatFlowStatus } from "@/pages/ChatFlows/types/chatflow.type";
import { Pill } from "@/pages/EmailMarketing/ui/email-ui";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import CustomConnectionLine from "./edges/CustomConnectionLine";
import CustomEdge from "./edges/CustomEdge";
import EmptyFlowState from "./EmptyFlowState";
import FlowEditorLoading from "./FlowEditorLoading";
import FlowNameDialog from "./FlowNameDialog";
import GenerateFlowModal from "./GenerateFlowModal";
import { nodeTypes } from "./nodes";
import NodeSettingsRenderer from "./nodeSetting/NodeSettingsRenderer";
import NodeSidebar from "./sidebar/NodeSidebar";
import type { TAppEdge, TAppNode, TAppNodeData, TButtonNodeData, TNodeType } from "./types/types";
import { validateActionNode, validateButtonNode, validateQuestionNode, validateSendMessageNode, validateTemplateNode } from "./utils/nodesValidation";
import { createInitialElementsData, migrateLegacyAskNodes } from "./utils/utils";

const ACTION_TYPES = new Set(["keyword", "condition", "set_attribute", "add_tag", "remove_tag", "delay", "goto", "end", "api_request", "handoff", "ask_address", "ask_location", "ask_media", "connect_flow"]);
/** Changes that alter the flow: not selecting, measuring, or a click that reports a "move" without moving. */
const changesFlow = (c: NodeChange | EdgeChange) => c.type !== "select" && c.type !== "dimensions" && !(c.type === "position" && !c.position);
const edgeTypes = { custom: CustomEdge };

/** Flow editor (Automation › Chatflows): steps on a canvas, a step library, a settings panel per step. */
export default function ChatbotFlowEditor() {
  // The step settings panels use React Flow's store, and sit beside the canvas, not inside it.
  return (
    <ReactFlowProvider>
      <FlowEditor />
    </ReactFlowProvider>
  );
}

function FlowEditor() {
  const { chatflowId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useMemo(() => new ToastMessageService(), []);
  const accountId = useAuthStore((s) => s.accountId);
  const permissions = useAccountAccessStore((s) => s.permissions);
  const canEdit = hasPermission(permissions, chatflowId ? PERMISSIONS.CHATBOTS.UPDATE : PERMISSIONS.CHATBOTS.CREATE);

  const [nodes, setNodes, onNodesChangeBase] = useNodesState<TAppNodeData | any>([]);
  const [edges, setEdges, onEdgesChangeBase] = useEdgesState<TAppEdge>([]);
  const [selectedNode, setSelectedNode] = useState<TAppNode | null>(null);
  const [nodeSettingOpen, setNodeSettingOpen] = useState(false);
  const [flowName, setFlowName] = useState("");
  const [flowId, setFlowId] = useState<string | null>(chatflowId ?? null);
  const [status, setStatus] = useState<TChatFlowStatus | null>(null);
  const [version, setVersion] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);

  const [nameOpen, setNameOpen] = useState(false);
  const pendingSave = useRef<TChatFlowStatus | null>(null);
  const [generateOpen, setGenerateOpen] = useState(params.get("ai") === "1" && !chatflowId);
  const [generateLoading, setGenerateLoading] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [saving, setSaving] = useState<TChatFlowStatus | null>(null);
  const [loading, setLoading] = useState(Boolean(chatflowId));
  const [missing, setMissing] = useState(false);
  const flow = useRef<ReactFlowInstance | null>(null);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      onNodesChangeBase(changes);
      if (changes.some(changesFlow)) setDirty(true);
    },
    [onNodesChangeBase],
  );
  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      onEdgesChangeBase(changes);
      if (changes.some(changesFlow)) setDirty(true);
    },
    [onEdgesChangeBase],
  );

  const removeEdge = useCallback(
    (id: string) => {
      setEdges((eds) => eds.filter((e) => e.id !== id));
      setDirty(true);
    },
    [setEdges],
  );

  const hydrateEdges = useCallback((list: TAppEdge[]) => list.map((edge: any) => ({ ...edge, type: "custom", data: { ...edge.data, onDelete: removeEdge } })), [removeEdge]);

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) => addEdge({ id: crypto.randomUUID(), ...connection, type: "custom", data: { onDelete: removeEdge } }, eds));
      setDirty(true);
    },
    [setEdges, removeEdge],
  );

  const validateFlow = () => {
    for (const value of nodes) {
      let result: { message: string; isValid: boolean } | null = null;
      if (value.type === "send_message") result = validateSendMessageNode(value.data.payload);
      else if (value.type === "button") result = validateButtonNode(value.data.payload as TButtonNodeData["payload"]);
      else if (value.type === "template") result = validateTemplateNode(value.data.payload);
      else if (value.type === "question") result = validateQuestionNode(value.data.payload);
      else if (value.type && ACTION_TYPES.has(value.type)) result = validateActionNode(value.type, value.data.payload);
      if (result && !result.isValid) {
        toast.error(`${value.data?.label || "A step"}: ${result.message}`);
        setSelectedNode(value as TAppNode);
        setNodeSettingOpen(true);
        flow.current?.fitView({ nodes: [{ id: value.id }], duration: 400, maxZoom: 1.1 });
        return false;
      }
    }
    return true;
  };

  /** New steps land in the middle of what's on screen, a little apart from each other. */
  const addNewNode = (type: TNodeType, label: string, preset?: string) => {
    const payload = createInitialElementsData(type);
    if (preset === "media" && payload && typeof payload === "object" && "interactive" in payload && payload.interactive.type === "button") {
      payload.interactive.header = { type: "image", image: { link: "" } };
    }
    const box = document.querySelector(".kyra-flow")?.getBoundingClientRect();
    const center = box && flow.current ? flow.current.screenToFlowPosition({ x: box.left + box.width / 2, y: box.top + box.height / 2 }) : { x: 0, y: 0 };
    const offset = (nodes.length % 5) * 28;
    const id = crypto.randomUUID();
    setNodes((nds) => [...nds, { id, type, position: { x: center.x - 140 + offset, y: center.y - 80 + offset }, data: { label, type, payload } as TAppNodeData }]);
    setDirty(true);
    setLibraryOpen(false);
  };

  const onNodeClick: NodeMouseHandler = useCallback((_, node) => {
    setSelectedNode(node as TAppNode);
    setNodeSettingOpen(true);
    setLibraryOpen(false);
  }, []);

  const load = useCallback(async () => {
    if (!chatflowId || !accountId) return;
    setLoading(true);
    try {
      const response = await chatflowService.getChatFlow(String(accountId), String(chatflowId));
      const data = response?.data?.doc as any;
      setNodes(migrateLegacyAskNodes(data?.nodes || []));
      setEdges(hydrateEdges(data?.edges || []));
      setFlowName(data?.name || "");
      setStatus((data?.status as TChatFlowStatus) ?? "draft");
      setVersion(typeof data?.version === "number" ? data.version : null);
      setDirty(false);
    } catch {
      setMissing(true);
    } finally {
      setLoading(false);
    }
  }, [accountId, chatflowId, hydrateEdges, setEdges, setNodes]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (next: TChatFlowStatus, name = flowName) => {
    if (!accountId || saving) return;
    if (!name.trim()) {
      pendingSave.current = next;
      setNameOpen(true);
      return;
    }
    if (!nodes.length) {
      toast.error("Add at least one step first.");
      setLibraryOpen(true);
      return;
    }
    if (next === "published" && !validateFlow()) return;
    setSaving(next);
    try {
      const payload = { nodes, edges, name: name.trim(), status: next };
      const response = flowId ? await chatflowService.updateChatFlow(String(accountId), flowId, payload) : await chatflowService.createChatFlow(String(accountId), payload);
      const doc = response?.data?.doc as any;
      setStatus(next);
      if (typeof doc?.version === "number") setVersion(doc.version);
      setDirty(false);
      toast.success(next === "published" ? (status === "published" ? "Live flow updated." : "Flow is live.") : "Draft saved.");
      if (!flowId && doc?.id) {
        setFlowId(String(doc.id));
        navigate(CHATFLOW_PATHS.edit(String(doc.id)), { replace: true });
      }
    } catch (error) {
      toast.apiError((error as ApiError)?.message || "Couldn't save the flow.");
    } finally {
      setSaving(null);
    }
  };

  const generateFlow = async (value: { name: string; prompt: string }) => {
    if (!accountId) return;
    setGenerateLoading(true);
    try {
      const response = await chatflowService.generateChatFlow(String(accountId), value);
      const generated = response?.data?.doc as any;
      if (!generated?.nodes?.length) {
        toast.error("The AI couldn't build a flow. Try a shorter description.");
        return;
      }
      setNodes(generated.nodes);
      setEdges(hydrateEdges(generated.edges || []));
      if (value.name) setFlowName(value.name);
      setSelectedNode(null);
      setNodeSettingOpen(false);
      setGenerateOpen(false);
      setDirty(true);
      requestAnimationFrame(() => flow.current?.fitView({ padding: 0.2, duration: 400 }));
      toast.success("Flow drafted. Check each step, then save or make it live.");
    } catch (error) {
      toast.apiError((error as ApiError)?.message || "Couldn't draft the flow.");
    } finally {
      setGenerateLoading(false);
    }
  };

  // Ctrl/Cmd + S saves a draft (or updates the live flow).
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && canEdit) {
        e.preventDefault();
        void saveRef.current(status === "published" ? "published" : "draft");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canEdit, status]);

  // Warn before leaving the page with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  useEffect(() => {
    if (!selectedNode || nodes.some((n) => n.id === selectedNode.id)) return;
    setSelectedNode(null);
    setNodeSettingOpen(false);
  }, [nodes, selectedNode]);

  const closeAi = () => {
    setGenerateOpen(false);
    if (params.get("ai")) {
      const p = new URLSearchParams(params);
      p.delete("ai");
      setParams(p, { replace: true });
    }
  };

  if (loading) return <FlowEditorLoading />;
  if (missing) return <EmptyFlowState />;

  const isLive = status === "published";
  const stateLabel = dirty
    ? { text: "Unsaved changes", tone: "warning" as const }
    : isLive
      ? { text: "Live", tone: "success" as const }
      : status === "archived"
        ? { text: "Archived", tone: "neutral" as const }
        : { text: flowId ? "Draft" : "New", tone: "neutral" as const };

  return (
    <div className="flex h-[calc(100dvh_-_8rem_-_env(safe-area-inset-bottom))] sm:h-[calc(100dvh-4rem)] min-h-[520px] flex-col bg-[var(--ky-bg-canvas)]">
      {/* Top bar */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 flex-[1_1_16rem] items-center gap-3">
          <Link
            to={CHATFLOW_PATHS.list()}
            aria-label="Back to chatflows"
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--ky-border)] text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
          >
            <ArrowLeft className="size-4" aria-hidden />
          </Link>
          <span className="hidden size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)] sm:grid" aria-hidden>
            <Workflow className="size-4" />
          </span>
          <div className="min-w-0">
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => {
                pendingSave.current = null;
                setNameOpen(true);
              }}
              className="group flex max-w-full items-center gap-1.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:cursor-default"
              title={canEdit ? "Rename" : undefined}
            >
              <h1 className="truncate text-[15px] font-semibold text-[var(--ky-text)]">{flowName || "Untitled flow"}</h1>
              {canEdit && <Pencil className="size-3.5 shrink-0 text-[var(--ky-text-secondary)] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />}
            </button>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--ky-text-secondary)]">
              <Pill tone={stateLabel.tone}>{stateLabel.text}</Pill>
              <span>
                {nodes.length} {nodes.length === 1 ? "step" : "steps"}
                {version ? ` · version ${Math.round(version)}` : ""}
              </span>
            </div>
          </div>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <KyraButton variant="ghost" size="sm" onClick={() => setGenerateOpen(true)} disabled={generateLoading} aria-label="Draft with AI">
              <Sparkles aria-hidden /> <span className="hidden md:inline">Draft with AI</span>
            </KyraButton>
            <KyraButton variant="secondary" size="sm" aria-expanded={libraryOpen} onClick={() => setLibraryOpen((v) => !v)}>
              <Plus aria-hidden className={cn("transition-transform duration-300", libraryOpen && "rotate-45")} /> Add step
            </KyraButton>
            {isLive ? (
              <KyraButton variant="ghost" size="sm" onClick={() => save("draft")} loading={saving === "draft"} loadingText="Saving…" disabled={saving != null} aria-label="Move to drafts">
                <FilePen aria-hidden /> <span className="hidden md:inline">Move to drafts</span>
              </KyraButton>
            ) : (
              <KyraButton variant="secondary" size="sm" onClick={() => save("draft")} loading={saving === "draft"} loadingText="Saving…" disabled={saving != null || (!dirty && !!flowId)}>
                <FilePen aria-hidden /> Save draft
              </KyraButton>
            )}
            <KyraButton size="sm" onClick={() => save("published")} loading={saving === "published"} loadingText="Publishing…" disabled={saving != null || (isLive && !dirty)}>
              {isLive && !dirty ? <Check aria-hidden /> : <Rocket aria-hidden />} {isLive ? (dirty ? "Update live flow" : "Live") : "Make live"}
            </KyraButton>
          </div>
        )}
      </header>

      {/* Canvas */}
      <div className="kyra-flow relative min-h-0 flex-1">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          onPaneClick={() => setLibraryOpen(false)}
          onInit={(instance) => {
            flow.current = instance;
            requestAnimationFrame(() => instance.fitView({ padding: 0.15, maxZoom: 1 }));
          }}
          nodesDraggable={canEdit}
          nodesConnectable={canEdit}
          connectionLineComponent={CustomConnectionLine}
          defaultEdgeOptions={{ type: "custom" }}
          minZoom={0.2}
          proOptions={{ hideAttribution: true }}
        >
          <Controls showFitView position="bottom-left" />
          <MiniMap position="bottom-right" pannable zoomable nodeBorderRadius={12} className="!hidden md:!block" />
          <Background gap={20} size={1.5} />
        </ReactFlow>

        {!nodes.length && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center p-6">
            <div className="pointer-events-auto max-w-sm rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-6 text-center shadow-[var(--ky-shadow-md)]">
              <span className="mx-auto grid size-11 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" aria-hidden>
                <Workflow className="size-5" />
              </span>
              <h2 className="mt-3 text-[15px] font-semibold text-[var(--ky-text)]">Start your flow</h2>
              <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Add a first step, like a welcome message, or describe the conversation and let AI draft it.</p>
              {canEdit && (
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <KyraButton variant="secondary" onClick={() => setGenerateOpen(true)}>
                    <Sparkles aria-hidden /> Draft with AI
                  </KyraButton>
                  <KyraButton onClick={() => setLibraryOpen(true)}>
                    <Plus aria-hidden /> Add step
                  </KyraButton>
                </div>
              )}
            </div>
          </div>
        )}

        <NodeSettingsRenderer open={nodeSettingOpen} onClose={() => setNodeSettingOpen(false)} node={selectedNode as TAppNode} />
        {libraryOpen && <NodeSidebar onAddNode={(type, label, preset) => addNewNode(type, label, preset)} onClose={() => setLibraryOpen(false)} />}
      </div>

      <GenerateFlowModal open={generateOpen} loading={generateLoading} flowName={flowName} onClose={closeAi} onGenerate={generateFlow} />

      <FlowNameDialog
        open={nameOpen}
        initialName={flowName}
        saving={saving != null}
        onClose={() => {
          setNameOpen(false);
          pendingSave.current = null;
        }}
        onSave={(name) => {
          setFlowName(name);
          setNameOpen(false);
          if (flowId && !pendingSave.current) setDirty(true);
          const next = pendingSave.current;
          pendingSave.current = null;
          if (next) void save(next, name);
          else if (!nodes.length) setLibraryOpen(true);
        }}
      />
    </div>
  );
}
