export const skillNames = ["review-add", "fix-and-verify"] as const;

export type Skill = Readonly<{
  name: (typeof skillNames)[number];
  description: string;
  instructions: string;
}>;

/** Reads the name, description and Markdown instructions of a bundled skill. */
export function parseSkill(markdown: string): Skill {
  const [, frontmatter, body] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(markdown) ?? [];
  const rawName = /^name: *(\S+) *$/m.exec(frontmatter ?? "")?.[1];
  const description = /^description: *(.+)$/m.exec(frontmatter ?? "")?.[1]?.trim();
  const instructions = body?.trim();
  const name = skillNames.find(id => id === rawName);
  if (!name || !description || !instructions) {
    throw new Error("Invalid SKILL.md: expected a supported name, description, and instructions");
  }
  return Object.freeze({ name, description, instructions });
}
