import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";

const CONFIG_PATH = path.join(
  process.env.USERPROFILE || "",
  "AppData",
  "Roaming",
  "Hadex GPT",
  "config.json"
);


export async function getRoot() {
  const raw = await fs.readFile(CONFIG_PATH, "utf8");

  let config;
  try {
    config = JSON.parse(raw);
  } catch (err) {
    throw new Error("config.json is not valid JSON: " + err.message);
  }

  if (typeof config.root !== "string" || !config.root.trim()) {
    throw new Error("Invalid root path in config.json (must be a non-empty string)");
  }

  const root = config.root.trim();

  if (!path.isAbsolute(root)) {
    throw new Error(
      "Invalid root in config.json: must be an absolute path like \"E:/Hadex-gpt\" (got: " +
        JSON.stringify(root) +
        ")"
    );
  }

  return path.resolve(root);
}

export default getRoot;