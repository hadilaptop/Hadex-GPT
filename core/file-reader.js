import fs from "node:fs/promises";
import path from "node:path";

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);

/**
 * Read one non-image file as UTF-8 text.
 * Image files must be handled by core/image-reader.js.
 */
export async function readFile(filePath) {
  if (typeof filePath !== "string" || !filePath.trim()) {
    throw new Error("A valid file path is required.");
  }

  const ext = path.extname(filePath).toLowerCase();
  if (IMAGE_EXTENSIONS.has(ext)) {
    throw new Error("Image files cannot be read with read_file. Use read_image instead.");
  }

  const content = await fs.readFile(filePath, "utf8");

  return {
    content: [
      {
        type: "text",
        text: content
      }
    ]
  };
}

export default readFile;
