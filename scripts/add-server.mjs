// stdout belongs to the MCP transport. The host sets cwd to the sample directory.
import { readFileSync } from "node:fs";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createAddCheckServer } from "../src/mcp.ts";

const server = await createAddCheckServer(() => readFileSync("add.js", "utf8"));
await server.connect(new StdioServerTransport());
