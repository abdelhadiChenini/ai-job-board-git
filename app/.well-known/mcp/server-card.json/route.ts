import {
  MCP_ENDPOINT,
  MCP_SERVER_INFO,
  MCP_TOOLS,
  PLATFORM_INFO,
} from "@/lib/agent";

export const dynamic = "force-static";

export function GET() {
  const card = {
    name: MCP_SERVER_INFO.name,
    version: MCP_SERVER_INFO.version,
    description: PLATFORM_INFO.description,
    serverInfo: MCP_SERVER_INFO,
    endpoint: MCP_ENDPOINT,
    transport: {
      type: "streamable-http",
      url: MCP_ENDPOINT,
    },
    capabilities: {
      tools: {},
    },
    tools: MCP_TOOLS,
  };

  return Response.json(card, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
