import { z } from "zod";

export const chatFlowStatusSchema = z.enum(["draft", "published", "archived"]);

export const chatFlowSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "Flow name is required"),
  description: z.string().optional(),
  status: chatFlowStatusSchema,
  nodes: z.array(z.any()),
  edges: z.array(z.any()),
  version: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type TChatFlowStatus = z.infer<typeof chatFlowStatusSchema>;
export type TChatFlow = z.infer<typeof chatFlowSchema>;

/** Who uses a flow: website chatbots and WhatsApp auto-reply. */
export type TChatFlowUsage = { chatbots: { id: string; name: string }[]; whatsapp: boolean };

/** A row of `GET /chatflow/:accountId?summary=1` (no nodes / edges). */
export type TChatFlowSummary = Omit<TChatFlow, "nodes" | "edges"> & { steps: number; usage: TChatFlowUsage; publishedAt?: string | null };

export type TChatFlowCounts = { all: number; draft: number; published: number; archived: number };
export type TChatFlowList = { docs: TChatFlowSummary[]; counts: TChatFlowCounts; pagination?: { totalDocs?: number; totalPages?: number } };
