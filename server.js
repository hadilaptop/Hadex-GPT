import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";

import { getPath } from "./core/path-resolver.js";
import { readFile } from "./core/file-reader.js";
import { readGlobalSkill } from "./core/global-skill-reader.js";
import { readImage } from "./core/image-reader.js";
import { listFiles } from "./core/file-lister.js";
import { writeFile } from "./core/file-writer.js";
import { editFile } from "./core/file-editor.js";
import { deleteFile } from "./core/file-deleter.js";
import { runCommand } from "./core/command-runner.js";
import { runDebugCommand } from "./core/debug-runner.js";
import { readDocument } from "./core/document-reader.js";
import { enforceToolPolicy } from "./core/policy.js";
import { requestContextManager } from "./core/request-context.js";
import { wrap, logMcpDiagnostic } from "./core/tool-wrapper.js";

const contextFields = {
  projectContextId: z.string().min(1).describe("Opaque project-context ID returned by begin_chat_context. The server resolves the associated chat and project from this ID."),
  parentRequestId: z.string().optional().describe("Optional MCP request ID of the parent tool operation when this call is a direct follow-up.")
};

const withContext = (fields) => ({ ...contextFields, ...fields });

logMcpDiagnostic("server_process_started", {
  node: process.version,
  platform: process.platform,
  cwd: process.cwd()
});

process.on("uncaughtExceptionMonitor", (err, origin) => {
  logMcpDiagnostic("process_uncaught_exception", {
    origin: String(origin || ""),
    error_name: String(err && err.name || "Error"),
    error_code: String(err && err.code || ""),
    message: String(err && err.message || err),
    stack: String(err && err.stack || "").slice(0, 12000)
  });
});
process.on("unhandledRejection", (reason) => {
  logMcpDiagnostic("process_unhandled_rejection", {
    message: String(reason && reason.message || reason),
    stack: String(reason && reason.stack || "").slice(0, 12000)
  });
});
process.on("warning", (warning) => {
  logMcpDiagnostic("process_warning", {
    name: String(warning && warning.name || ""),
    message: String(warning && warning.message || warning),
    stack: String(warning && warning.stack || "").slice(0, 8000)
  });
});
process.on("beforeExit", (code) => logMcpDiagnostic("process_before_exit", { code }));
process.on("exit", (code) => logMcpDiagnostic("process_exit", { code }));

const server = new McpServer({
  name: "Hadex-gpt",
  version: "1.0.0"
});

server.registerTool(
  "begin_chat_context",
  {
    description: "Start a new isolated Hadex chat/project context before using any other Hadex tool in this chat. Supply the selected projectRoot relative to the active workspace. Use only the returned projectContextId in later tool calls; the server resolves its chat and project identifiers from the registered context. To add another project to the same chat, call this tool again with the existing chatContextId and the new projectRoot. Never reuse projectContextId values from another chat.",
    inputSchema: {
      projectRoot: z.string().min(1).describe("Selected project directory inside the active workspace, for example hadex-gpt/Hadex/Hadex-gpt."),
      chatContextId: z.string().optional().describe("Existing chatContextId returned earlier in this same chat, only when registering an additional project."),
      parentRequestId: z.string().optional()
    }
  },
  wrap("begin_chat_context", async (args, sdkContext) => {
    enforceToolPolicy("begin_chat_context", { projectRoot: args.projectRoot });
    const context = await requestContextManager.beginChatContext(args, sdkContext);
    logMcpDiagnostic("chat_project_context_created", {
      chatContextId: context.chatContextId,
      projectContextId: context.projectContextId,
      projectId: context.projectId,
      projectRoot: context.projectRoot,
      sessionId: context.sessionId,
      context_expires_in_ms: context.expiresInMs
    });
    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          ...context,
          instructions: "Include only projectContextId in subsequent Hadex tool calls. The server resolves chatContextId and projectId from this registered context. Use chatContextId only when registering another project in the same chat. Never share projectContextId with another chat."
        }, null, 2)
      }]
    };
  }, { allowBootstrap: true })
);

server.registerTool(
  "list_files",
  {
    description: "List file and folder metadata for any directory inside the active workspace. Relative paths are anchored at the selected project root; absolute paths inside the workspace are also accepted. Include the projectContextId returned for this chat/project.",
    inputSchema: withContext({
      path: z.string().default(".")
    })
  },
  wrap("list_files", async ({ path: p }, _sdkContext, context) => {
    enforceToolPolicy("list_files", { path: p });
    const directoryPath = await getPath(p, context.projectRoot);
    return await listFiles(directoryPath);
  })
);

server.registerTool(
  "read_global_skill",
  {
    description: "Read the complete fixed Hadex Global Skill. First call begin_chat_context. Include its projectContextId in this call. A successful read returns a one-use permitToken and issuingRequestId; pass both to the immediately following read_file call with the same projectContextId. Each read_file requires a fresh permit.",
    inputSchema: withContext({})
  },
  wrap("read_global_skill", async (_args, sdkContext, context) => {
    enforceToolPolicy("read_global_skill");
    const result = await readGlobalSkill();
    if (result && !result.isError) {
      const rawRequestId = sdkContext && sdkContext.mcpReq && sdkContext.mcpReq.id;
      const issuingRequestId = rawRequestId === undefined || rawRequestId === null ? null : String(rawRequestId);
      const permit = requestContextManager.issueGlobalSkillPermit(context, issuingRequestId);
      return {
        ...result,
        content: [
          ...(Array.isArray(result.content) ? result.content : []),
          {
            type: "text",
            text: "HADEX_READ_FILE_PERMIT\n" + JSON.stringify({
              permitToken: permit.token,
              issuingRequestId,
              expiresInMs: permit.expiresInMs,
              chatContextId: context.chatContextId,
              projectContextId: context.projectContextId,
              projectId: context.projectId
            })
          }
        ]
      };
    }
    return result;
  })
);

server.registerTool(
  "read_file",
  {
    description: "Read exactly one non-image text/source file inside the active workspace. Relative paths are anchored at the selected project root; paths may reach sibling projects but must remain inside the workspace. Include only projectContextId. Before every read_file call, successfully call read_global_skill with the same projectContextId and pass its one-use permitToken.",
    inputSchema: withContext({
      path: z.string().min(1).describe("Path to exactly one non-image text or source file, relative to the selected project root or absolute inside the active workspace."),
      permitToken: z.string().min(1).describe("One-use permitToken returned by the immediately preceding read_global_skill call for this same chat and project.")
    })
  },
  wrap("read_file", async ({ path: p, permitToken }, sdkContext, context) => {
    const consumedPermit = requestContextManager.consumeGlobalSkillPermit({ permitToken }, context, sdkContext);
    logMcpDiagnostic("global_skill_permit_consumed", {
      permitIssuedByRequestId: consumedPermit.issuingRequestId
    });
    enforceToolPolicy("read_file", { path: p });
    const filePath = await getPath(p, context.projectRoot);
    return await readFile(filePath);
  })
);

server.registerTool(
  "read_document",
  {
    description: "Read one PDF, DOCX, or XLSX document inside the active workspace. Relative paths are anchored at the selected project root; absolute paths inside the workspace are accepted. For PDFs, pages without text are rendered to temporary PNG files under the selected project's .hadex-temp folder; read each returned image sequentially with read_image using the same context.",
    inputSchema: withContext({
      path: z.string().min(1).describe("Path to one PDF, DOCX, or XLSX document relative to the selected project root or absolute inside the active workspace."),
      pageStart: z.number().int().min(1).optional(),
      pageEnd: z.number().int().min(1).optional(),
      sheetName: z.string().optional(),
      maxChars: z.number().int().min(1000).max(100000).optional()
    })
  },
  wrap("read_document", async (args, _sdkContext, context) => {
    enforceToolPolicy("read_document", { path: args.path });
    const filePath = await getPath(args.path, context.projectRoot);
    return await readDocument(filePath, args, context.projectRoot);
  })
);

server.registerTool(
  "read_image",
  {
    description: "Read the actual visual content of exactly one PNG, JPG, JPEG, or WebP image inside the active workspace. Relative paths are anchored at the selected project root; absolute paths inside the workspace are accepted. The server validates the format and optimizes a copy in memory when required; it never changes the original.",
    inputSchema: withContext({
      path: z.string().min(1).describe("Path to exactly one supported image file, relative to the selected project root or absolute inside the active workspace.")
    })
  },
  wrap("read_image", async ({ path: p }, _sdkContext, context) => {
    enforceToolPolicy("read_image", { path: p });
    const filePath = await getPath(p, context.projectRoot);
    return await readImage(filePath);
  })
);

server.registerTool(
  "write_file",
  {
    description: "Write a file anywhere inside the active workspace. Relative paths are anchored at the selected project root; absolute paths inside the workspace are accepted. Include the projectContextId returned by begin_chat_context.",
    inputSchema: withContext({
      path: z.string().min(1),
      content: z.string()
    })
  },
  wrap("write_file", async ({ path: p, content }, _sdkContext, context) => {
    enforceToolPolicy("write_file", { path: p });
    const filePath = await getPath(p, context.projectRoot);
    return await writeFile(filePath, content, p);
  })
);

server.registerTool(
  "edit_file",
  {
    description: "Safely replace exact text inside one existing UTF-8 file anywhere in the active workspace without rewriting it from a separately supplied full-file draft. oldText must match exactly and, by default, exactly once. If it is missing or ambiguous, the file is not changed. Use dryRun=true to validate and preview the replacement without saving. Include the projectContextId returned by begin_chat_context; the server resolves the remaining context metadata.",
    inputSchema: withContext({
      path: z.string().min(1).describe("Path to one existing text/source file, relative to the selected project root or absolute inside the active workspace."),
      oldText: z.string().min(1).describe("Exact existing text to locate; matching is case-sensitive."),
      newText: z.string().describe("Replacement text. An empty string removes the matched text."),
      expectedOccurrences: z.number().int().min(1).default(1).describe("Exact number of matches required before editing; defaults to one."),
      dryRun: z.boolean().default(false).describe("When true, validate the edit but do not save the file.")
    })
  },
  wrap("edit_file", async ({ path: p, oldText, newText, expectedOccurrences, dryRun }, _sdkContext, context) => {
    enforceToolPolicy("edit_file", { path: p, oldText, newText, expectedOccurrences, dryRun });
    const filePath = await getPath(p, context.projectRoot);
    return await editFile(filePath, { oldText, newText, expectedOccurrences, dryRun }, p);
  })
);

server.registerTool(
  "delete_file",
  {
    description: "Delete one regular file inside the active workspace. The workspace root itself, directories, and symbolic links are not allowed. Include the projectContextId returned by begin_chat_context; the server resolves the remaining context metadata.",
    inputSchema: withContext({
      path: z.string().min(1)
    })
  },
  wrap("delete_file", async ({ path: p }, _sdkContext, context) => {
    enforceToolPolicy("delete_file", { path: p });
    const filePath = await getPath(p, context.projectRoot, { preserveSymlinkPath: true });
    return await deleteFile(filePath, p);
  })
);

server.registerTool(
  "run_command",
  {
    description: "Run a Windows command with the selected project root as its initial working directory. Include the projectContextId returned by begin_chat_context; the server resolves the remaining context metadata. By explicit user instruction this command remains unrestricted and can access paths outside the selected project; projectRoot sets cwd and correlation only, not a security sandbox.",
    inputSchema: withContext({
      command: z.string()
    })
  },
  wrap("run_command", async ({ command }, _sdkContext, context) => {
    return await runCommand(command, context.projectRoot);
  })
);

server.registerTool(
  "debug_project",
  {
    description: "Run a focused project test or diagnostic command in any directory inside the active workspace. Include the projectContextId returned by begin_chat_context; the server resolves the remaining context metadata. Relative working-directory paths are anchored at the selected project root; absolute paths inside the active workspace are also accepted. The selected project root is the default working directory, not an access boundary. This tool sets cwd but is not an operating-system sandbox.",
    inputSchema: withContext({
      command: z.string().min(1).describe("A focused project test or diagnostic command."),
      path: z.string().default(".").describe("Working directory anywhere inside the active workspace; relative paths start at the selected project root."),
      timeoutMs: z.number().int().min(1000).max(300000).default(120000)
    })
  },
  wrap("debug_project", async ({ command, path: p, timeoutMs }, _sdkContext, context) => {
    enforceToolPolicy("debug_project", { command, path: p });
    const workingDirectory = await getPath(p, context.projectRoot);
    return await runDebugCommand(command, workingDirectory, timeoutMs);
  })
);

const transport = new StdioServerTransport();

transport.onerror = (error) => {
  logMcpDiagnostic("mcp_transport_error", {
    error_name: String(error && error.name || "Error"),
    error_code: String(error && error.code || ""),
    message: String(error && error.message || error),
    stack: String(error && error.stack || "").slice(0, 12000)
  });
};
transport.onclose = () => logMcpDiagnostic("mcp_transport_closed");

logMcpDiagnostic("mcp_connect_started");
try {
  await server.connect(transport);
  logMcpDiagnostic("mcp_connect_succeeded");
} catch (error) {
  logMcpDiagnostic("mcp_connect_failed", {
    error_name: String(error && error.name || "Error"),
    error_code: String(error && error.code || ""),
    message: String(error && error.message || error),
    stack: String(error && error.stack || "").slice(0, 12000)
  });
  throw error;
}
