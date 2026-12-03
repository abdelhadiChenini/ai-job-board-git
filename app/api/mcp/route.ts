import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import {
  buildOpportunitiesUrl,
  MCP_SERVER_INFO,
  MCP_TOOLS,
  PLATFORM_INFO,
  SITE_URL,
} from "@/lib/agent";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

type JsonRpcId = string | number | null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getId(value: unknown): JsonRpcId {
  if (isRecord(value)) {
    const id = value.id;
    if (typeof id === "string" || typeof id === "number") return id;
  }
  return null;
}

function rpcResult(id: JsonRpcId, result: unknown) {
  return Response.json(
    { jsonrpc: "2.0", id, result },
    { headers: CORS_HEADERS },
  );
}

function rpcError(
  id: JsonRpcId,
  code: number,
  message: string,
  status = 200,
) {
  return Response.json(
    { jsonrpc: "2.0", id, error: { code, message } },
    { status, headers: CORS_HEADERS },
  );
}

function readString(
  args: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = args[key];
  return typeof value === "string" && value.trim() !== ""
    ? value.trim()
    : undefined;
}

async function searchOpportunities(args: Record<string, unknown>) {
  const query = readString(args, "query");
  const category = readString(args, "category");
  const region = readString(args, "region");
  const platform = readString(args, "platform");

  const where: Prisma.JobOfferWhereInput = {};
  if (query) {
    where.OR = [
      { title: { contains: query } },
      { description: { contains: query } },
      { aiLabName: { contains: query } },
    ];
  }
  if (category) where.category = category;
  if (region) where.region = region;
  if (platform) where.platform = { name: platform };

  const jobs = await prisma.jobOffer.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      title: true,
      slug: true,
      aiLabName: true,
      category: true,
      region: true,
      platform: { select: { name: true } },
    },
  });

  return {
    url: buildOpportunitiesUrl({ query, category, region, platform }),
    filters: {
      query: query ?? null,
      category: category ?? null,
      region: region ?? null,
      platform: platform ?? null,
    },
    count: jobs.length,
    opportunities: jobs.map((job) => ({
      title: job.title,
      aiLabName: job.aiLabName,
      platform: job.platform.name,
      category: job.category,
      region: job.region,
      url: job.slug
        ? `${SITE_URL}/opportunities/${job.slug}`
        : `${SITE_URL}/opportunities`,
    })),
  };
}

async function executeTool(name: string, args: Record<string, unknown>) {
  if (name === "search_opportunities") {
    return searchOpportunities(args);
  }
  if (name === "get_platform_info") {
    return PLATFORM_INFO;
  }
  throw new Error(`Unknown tool: ${name}`);
}

export async function POST(req: NextRequest) {
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return rpcError(null, -32700, "Parse error", 400);
  }

  if (Array.isArray(payload)) {
    return rpcError(null, -32600, "Batch requests are not supported", 400);
  }

  if (
    !isRecord(payload) ||
    payload.jsonrpc !== "2.0" ||
    typeof payload.method !== "string"
  ) {
    return rpcError(getId(payload), -32600, "Invalid Request", 400);
  }

  const id = getId(payload);
  const method = payload.method;
  const params = isRecord(payload.params) ? payload.params : {};

  if (method.startsWith("notifications/") && !("id" in payload)) {
    return new Response(null, { status: 202, headers: CORS_HEADERS });
  }

  if (method === "initialize") {
    return rpcResult(id, {
      protocolVersion: "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: MCP_SERVER_INFO,
    });
  }

  if (method === "ping") {
    return rpcResult(id, {});
  }

  if (method === "tools/list") {
    return rpcResult(id, { tools: MCP_TOOLS });
  }

  if (method === "tools/call") {
    const name = params.name;
    if (typeof name !== "string") {
      return rpcError(id, -32602, "Missing tool name");
    }
    if (!MCP_TOOLS.some((tool) => tool.name === name)) {
      return rpcError(id, -32602, `Unknown tool: ${name}`);
    }

    const args = isRecord(params.arguments) ? params.arguments : {};

    try {
      const result = await executeTool(name, args);
      return rpcResult(id, {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
        isError: false,
      });
    } catch {
      return rpcResult(id, {
        content: [
          {
            type: "text",
            text: "The tool call failed. Please try again or browse https://ameelai.com/opportunities.",
          },
        ],
        isError: true,
      });
    }
  }

  return rpcError(id, -32601, `Method not found: ${method}`);
}

export function GET() {
  return Response.json(
    {
      error: "Method Not Allowed",
      message: "Use POST with a JSON-RPC 2.0 request body.",
    },
    { status: 405, headers: { ...CORS_HEADERS, Allow: "POST, OPTIONS" } },
  );
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
