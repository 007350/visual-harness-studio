import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import type { Tool as McpTool } from "@modelcontextprotocol/sdk/types.js";
import { addCheckMessage, BUGGY_FILE, CHECK_ADD_TOOL, checkAddSource } from "./add-check.ts";
import type { LoopRuntime, ToolResult } from "./loop.ts";
import type { ToolCall } from "./permission.ts";

export type { McpTool };

export type WorkspaceMcp = {
  // Only the host knows whether it launched the bundled, audited checker.
  readonly bundledChecker: boolean;
  serverInfo: { name: string; version: string };
  tools: readonly McpTool[];
  callTool(call: ToolCall): Promise<ToolResult>;
  close(): Promise<void>;
};

const addTool = {
  name: CHECK_ADD_TOOL,
  description: "Statically check whether the workspace add.js uses addition, subtraction, or an unrecognized implementation.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true, openWorldHint: false },
} satisfies McpTool;

export async function createAddCheckServer(readSource: () => string | Promise<string>) {
  const [{ Server }, { CallToolRequestSchema, ErrorCode, ListToolsRequestSchema, McpError }] = await Promise.all([
    import("@modelcontextprotocol/sdk/server/index.js"),
    import("@modelcontextprotocol/sdk/types.js"),
  ]);
  const server = new Server({ name: "visual-harness-add-check", version: "1.0.0" }, {
    capabilities: { tools: {} },
  });
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: [addTool] }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    if (params.name !== CHECK_ADD_TOOL) {
      throw new McpError(ErrorCode.InvalidParams, `Unknown tool: ${params.name}`);
    }
    if (Object.keys(params.arguments ?? {}).length > 0) {
      throw new McpError(ErrorCode.InvalidParams, `${CHECK_ADD_TOOL} takes no arguments`);
    }
    try {
      const status = checkAddSource(await readSource());
      return { content: [{ type: "text", text: addCheckMessage(status) }], structuredContent: { status } };
    } catch (error) {
      return { content: [{ type: "text", text: `Could not check ${BUGGY_FILE}: ${errorMessage(error)}` }], isError: true };
    }
  });
  return server;
}

export async function connectMcpTransport(
  transport: Transport,
  { bundledChecker = false }: { bundledChecker?: boolean } = {},
): Promise<WorkspaceMcp> {
  const [{ Client }, { CallToolResultSchema }] = await Promise.all([
    import("@modelcontextprotocol/sdk/client/index.js"),
    import("@modelcontextprotocol/sdk/types.js"),
  ]);
  const client = new Client({ name: "visual-harness-studio", version: "1.0.0" });
  try {
    await client.connect(transport);
    const serverInfo = client.getServerVersion();
    if (!serverInfo) throw new Error("MCP initialize did not return server information");
    const { tools } = await client.listTools();
    return {
      serverInfo,
      bundledChecker,
      tools,
      async callTool(call) {
        try {
          const response = await client.callTool({ name: call.name, arguments: call.args });
          const result = CallToolResultSchema.parse(response);
          const output = result.content
            .flatMap((item) => item.type === "text" ? [item.text] : [])
            .join("\n");
          return { name: call.name, ok: !result.isError, output };
        } catch (error) {
          return { name: call.name, ok: false, output: `MCP ${call.name}: ${errorMessage(error)}` };
        }
      },
      close: () => client.close(),
    };
  } catch (error) {
    await client.close();
    throw error;
  }
}

export async function connectWorkspaceMcp(executeTool: LoopRuntime["executeTool"]): Promise<WorkspaceMcp> {
  const [{ InMemoryTransport }, server] = await Promise.all([
    import("@modelcontextprotocol/sdk/inMemory.js"),
    createAddCheckServer(async () => {
      const result = await executeTool({ name: "read_file", args: { path: BUGGY_FILE } });
      if (!result.ok) throw new Error(result.output);
      return result.output;
    }),
  ]);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(serverTransport);
    const mcp = await connectMcpTransport(clientTransport, { bundledChecker: true });
    return {
      ...mcp,
      async close() {
        await mcp.close();
        await server.close();
      },
    };
  } catch (error) {
    await server.close();
    throw error;
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
