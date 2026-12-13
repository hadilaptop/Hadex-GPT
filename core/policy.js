import path from "node:path";

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const DOCUMENT_EXTENSIONS = new Set([".pdf", ".docx", ".xlsx"]);
const REGISTERED_TOOLS = new Set([
  "begin_chat_context",
  "list_files",
  "read_file",
  "read_global_skill",
  "read_image",
  "read_document",
  "write_file",
  "edit_file",
  "delete_file",
  "debug_project"
]);

/**
 * Enforces Hadex MCP tool policies.
 * run_command is intentionally excluded and remains unrestricted by user decision.
 */
export function enforceToolPolicy(toolName, args = {}) {
  if (toolName === "run_command") {
    return { allowed: true, policy: "unrestricted-by-user-choice" };
  }

  if (!REGISTERED_TOOLS.has(toolName)) {
    throw new Error("Policy denied: unrecognized Hadex tool.");
  }

  if (toolName === "begin_chat_context") {
    if (typeof args.projectRoot !== "string" || !args.projectRoot.trim()) {
      throw new Error("Policy denied: begin_chat_context requires a selected projectRoot.");
    }
    return { allowed: true, policy: "chat-and-project-context-bootstrap" };
  }

  if (toolName === "read_global_skill") {
    return { allowed: true, policy: "fixed-global-skill-read-only" };
  }

  if (toolName === "read_file") {
    if (typeof args.path !== "string" || !args.path.trim()) {
      throw new Error("Policy denied: read_file requires exactly one file path.");
    }

    if (args.path.includes("\n") || args.path.includes("\r") || args.path.includes("\0")) {
      throw new Error("Policy denied: invalid characters in file path.");
    }

    const extension = path.extname(args.path).toLowerCase();
    if (IMAGE_EXTENSIONS.has(extension)) {
      throw new Error("Policy denied: read_file accepts text files only. Use read_image for image files.");
    }

    if (DOCUMENT_EXTENSIONS.has(extension)) {
      throw new Error("Policy denied: use read_document for PDF, DOCX, and XLSX files.");
    }

    return { allowed: true, policy: "standard-text-file-read" };
  }

  if (toolName === "read_document") {
    if (typeof args.path !== "string" || !args.path.trim()) {
      throw new Error("Policy denied: read_document requires exactly one document path.");
    }
    if (args.path.includes("\n") || args.path.includes("\r") || args.path.includes("\0")) {
      throw new Error("Policy denied: invalid characters in file path.");
    }
    const extension = path.extname(args.path).toLowerCase();
    if (!DOCUMENT_EXTENSIONS.has(extension)) {
      throw new Error("Policy denied: read_document supports PDF, DOCX, and XLSX only.");
    }
    return { allowed: true, policy: "document-reader-with-workspace-path-validation" };
  }

  if (toolName === "read_image") {
    if (typeof args.path !== "string" || !args.path.trim()) {
      throw new Error("Policy denied: read_image requires exactly one image path.");
    }

    if (args.path.includes("\n") || args.path.includes("\r") || args.path.includes("\0")) {
      throw new Error("Policy denied: invalid characters in file path.");
    }

    const extension = path.extname(args.path).toLowerCase();
    if (!IMAGE_EXTENSIONS.has(extension)) {
      throw new Error("Policy denied: read_image supports PNG, JPG, JPEG, and WebP only.");
    }

    return { allowed: true, policy: "image-content-must-flow-through-image-reader" };
  }

  if (toolName === "list_files") {
    if (typeof args.path !== "string") {
      throw new Error("Policy denied: list_files requires a single directory path.");
    }
    return { allowed: true, policy: "metadata-listing-only" };
  }

  if (toolName === "write_file" || toolName === "edit_file" || toolName === "delete_file") {
    if (typeof args.path !== "string" || !args.path.trim()) {
      throw new Error("Policy denied: a single valid file path is required.");
    }
    if (args.path.includes("\n") || args.path.includes("\r") || args.path.includes("\0")) {
      throw new Error("Policy denied: invalid characters in file path.");
    }

    if (toolName === "edit_file") {
      if (typeof args.oldText !== "string" || !args.oldText.length) {
        throw new Error("Policy denied: edit_file requires non-empty oldText.");
      }
      if (typeof args.newText !== "string") {
        throw new Error("Policy denied: edit_file requires newText.");
      }
      if (args.expectedOccurrences !== undefined &&
          (!Number.isInteger(args.expectedOccurrences) || args.expectedOccurrences < 1)) {
        throw new Error("Policy denied: expectedOccurrences must be a positive integer.");
      }
      if (args.dryRun !== undefined && typeof args.dryRun !== "boolean") {
        throw new Error("Policy denied: dryRun must be a boolean.");
      }
      const extension = path.extname(args.path).toLowerCase();
      if (IMAGE_EXTENSIONS.has(extension) || DOCUMENT_EXTENSIONS.has(extension)) {
        throw new Error("Policy denied: edit_file supports text/source files only.");
      }
    }
    return { allowed: true, policy: "workspace-path-validation-required" };
  }

  if (toolName === "debug_project") {
    if (typeof args.command !== "string" || !args.command.trim()) {
      throw new Error("Policy denied: debug_project requires a non-empty diagnostic command.");
    }
    if (typeof args.path !== "string" || !args.path.trim()) {
      throw new Error("Policy denied: debug_project requires a project working directory.");
    }
    if (args.path.includes("\n") || args.path.includes("\r") || args.path.includes("\0")) {
      throw new Error("Policy denied: invalid characters in debug_project path.");
    }
    return { allowed: true, policy: "workspace-contained-diagnostic-working-directory" };
  }

  throw new Error("Policy denied: no policy rule matched this operation.");
}

export default enforceToolPolicy;
