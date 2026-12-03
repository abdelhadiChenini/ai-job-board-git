"use client";

import { useEffect } from "react";
import {
  MCP_TOOLS,
  PLATFORM_INFO,
  summarizeOpportunitySearch,
} from "@/lib/agent";

type WebMcpTool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args?: Record<string, unknown>) => unknown | Promise<unknown>;
};

type ModelContext = {
  registerTool?: (tool: WebMcpTool) => void | Promise<void>;
};

type NavigatorWithModelContext = Navigator & {
  modelContext?: ModelContext;
};

let registered = false;

function readString(
  args: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = args[key];
  return typeof value === "string" ? value : undefined;
}

export default function WebMcpTools() {
  useEffect(() => {
    if (registered) return;

    const modelContext = (navigator as NavigatorWithModelContext).modelContext;
    if (!modelContext?.registerTool) return;

    const searchDefinition = MCP_TOOLS.find(
      (tool) => tool.name === "search_opportunities",
    );
    const infoDefinition = MCP_TOOLS.find(
      (tool) => tool.name === "get_platform_info",
    );

    const tools: WebMcpTool[] = [];

    if (searchDefinition) {
      tools.push({
        ...searchDefinition,
        execute: (args = {}) =>
          summarizeOpportunitySearch({
            query: readString(args, "query"),
            category: readString(args, "category"),
            region: readString(args, "region"),
            platform: readString(args, "platform"),
          }),
      });
    }

    if (infoDefinition) {
      tools.push({
        ...infoDefinition,
        execute: () => PLATFORM_INFO,
      });
    }

    registered = true;
    for (const tool of tools) {
      try {
        const pending = modelContext.registerTool(tool);
        if (pending && typeof pending.catch === "function") {
          pending.catch(() => {});
        }
      } catch {
        // Ignore registration failures; WebMCP is an optional enhancement.
      }
    }
  }, []);

  return null;
}
