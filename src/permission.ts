export const permissionPolicies = ["allow", "read-only", "ask-before-write"] as const;
export type PermissionPolicy = (typeof permissionPolicies)[number];
export type ToolCall = { name: string; args: Record<string, string> };

export type PermissionEngine = (
  call: ToolCall, ask: ((call: ToolCall) => Promise<boolean>) | undefined, trustedReadOnly: boolean,
) => Promise<string | undefined>;

export async function authorizeTool(
  call: ToolCall,
  policy: PermissionPolicy = "allow",
  ask?: (call: ToolCall) => Promise<boolean>,
  trustedReadOnly = false,
): Promise<string | undefined> {
  if (call.name === "read_file" || trustedReadOnly || policy === "allow") return;
  if (policy === "read-only") return "permission denied: workspace is read-only";
  if (!(await ask?.(call))) return "permission denied: write approval was not granted";
}
