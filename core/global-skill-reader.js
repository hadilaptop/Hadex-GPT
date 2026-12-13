import fs from "node:fs/promises";

const GLOBAL_SKILL_PATH =
  "E:\\hadex-gpt\\Hadex\\Hadex-gpt\\skills\\GLOBAL.md";

/**
 * Read the fixed global skill file from the Hadex GPT installation.
 * No path is accepted from the model.
 */
export async function readGlobalSkill() {
  const stat = await fs.stat(GLOBAL_SKILL_PATH);
  if (!stat.isFile()) {
    throw new Error("Global skill is not a regular file: " + GLOBAL_SKILL_PATH);
  }

  const content = await fs.readFile(GLOBAL_SKILL_PATH, "utf8");
  if (!content.trim()) {
    throw new Error("Global skill file is empty: " + GLOBAL_SKILL_PATH);
  }

  return {
    content: [
      {
        type: "text",
        text: content
      }
    ]
  };
}

export default readGlobalSkill;
