export type Skill = Readonly<{
  name: "review-add" | "fix-and-verify";
  description: string;
  instructions: string;
}>;

/** Reads the name, description and Markdown instructions of a bundled skill. */
export function parseSkill(markdown: string): Skill {
  const [, frontmatter, body] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(markdown) ?? [];
  const name = /^name: *(\S+) *$/m.exec(frontmatter ?? "")?.[1];
  const description = /^description: *(.+)$/m.exec(frontmatter ?? "")?.[1]?.trim();
  const instructions = body?.trim();
  if ((name !== "review-add" && name !== "fix-and-verify") || !description || !instructions) {
    throw new Error("Invalid SKILL.md: expected a supported name, description, and instructions");
  }
  return Object.freeze({ name, description, instructions });
}
