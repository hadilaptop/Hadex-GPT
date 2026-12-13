import fs from "node:fs/promises";
import path from "node:path";

export async function listFiles(directoryPath) {
  const absolutePath = path.resolve(directoryPath);
  const files = await fs.readdir(absolutePath, { withFileTypes: true });

  return {
    content: [{
      type: "text",
      text: JSON.stringify({
        path: absolutePath,
        files: files.map(function (file) {
          return {
            name: file.name,
            type: file.isDirectory() ? "directory" : "file"
          };
        })
      }, null, 2)
    }]
  };
}

export default listFiles;