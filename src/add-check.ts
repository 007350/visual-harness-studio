export const BUGGY_FILE = "add.js";
export const CHECK_ADD_TOOL = "check_add";

type AddStatus = "addition" | "subtraction" | "unknown";

export function hasAddCheck(tools: readonly { name: string; annotations?: { readOnlyHint?: boolean } }[]): boolean {
  return tools.some((tool) => tool.name === CHECK_ADD_TOOL && tool.annotations?.readOnlyHint === true);
}

export function checkAddSource(source: string): AddStatus {
  const operation = /^\s*export\s+function\s+add\s*\(\s*a\s*,\s*b\s*\)\s*\{\s*return[ \t]+a\s*([+-])\s*b\s*;?\s*\}\s*$/.exec(source)?.[1];
  if (operation === "+") return "addition";
  if (operation === "-") return "subtraction";
  return "unknown";
}

export function addCheckMessage(status: AddStatus): string {
  if (status === "addition") return "add.js uses addition (return a + b;).";
  if (status === "subtraction") return "add.js uses subtraction (return a - b;).";
  return "Could not identify the operation in add.js.";
}
