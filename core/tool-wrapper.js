import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomUUID } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { requestContextManager } from "./request-context.js";

const DIAGNOSTIC_DIR = fileURLToPath(new URL("../logs/", import.meta.url));
const DIAGNOSTIC_FILE = path.join(DIAGNOSTIC_DIR, "mcp-diagnostic.jsonl");
const SERVER_INSTANCE_ID = "srv_" + randomUUID();
const diagnosticStorage = new AsyncLocalStorage();

function safeText(value, maxLength = 4000) {
  return String(value ?? "")
    .replace(/data:[^;,\s]+;base64,[a-z0-9+/=]+/gi, "[REDACTED_DATA_URI]")
    .replace(/[a-z0-9+/]{160,}={0,2}/gi, "[REDACTED_BASE64]")
    .replace(/((?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|secret|authorization)\s*[:=]\s*)[^\s,;]+/gi, "$1[REDACTED]")
    .replace(/[A-Z]:\\[^\r\n"'<>|]+/gi, "<path>")
    .replace(/(?:\\\\[^\s\\]+\\[^\r\n"'<>|]+)+/g, "<network-path>")
    .slice(0, maxLength);
}

export function sanitizeDiagnosticValue(value, key = "", depth = 0) {
  if (depth > 5) return "[MAX_DEPTH]";
  if (/^(content|data|stdout|stderr|prompt|base64|buffer|documenttext|filecontent|rawresult)$/i.test(key)) {
    return "[REDACTED]";
  }
  if (key.toLowerCase() === "command" && typeof value === "string") {
    return {
      redacted: true,
      length: value.length,
      sha256: createHash("sha256").update(value).digest("hex").slice(0, 16)
    };
  }
  if (typeof value === "string") return safeText(value);
  if (typeof value === "number" || typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) return value.slice(0, 30).map((item) => sanitizeDiagnosticValue(item, "", depth + 1));
  if (value && typeof value === "object") {
    const result = {};
    for (const [childKey, childValue] of Object.entries(value).slice(0, 50)) {
      result[childKey] = sanitizeDiagnosticValue(childValue, childKey, depth + 1);
    }
    return result;
  }
  return String(value);
}

function currentCorrelation() {
  return diagnosticStorage.getStore() || {};
}

export function runWithDiagnosticContext(context, callback) {
  return diagnosticStorage.run(context || {}, callback);
}

export function buildDiagnosticEntry(event, details = {}) {
  return sanitizeDiagnosticValue({
    time: new Date().toISOString(),
    pid: process.pid,
    serverInstanceId: SERVER_INSTANCE_ID,
    ...currentCorrelation(),
    event,
    ...details
  });
}

export function logMcpDiagnostic(event, details = {}) {
  const entry = buildDiagnosticEntry(event, details);
  try {
    fs.mkdirSync(DIAGNOSTIC_DIR, { recursive: true });
    fs.appendFileSync(DIAGNOSTIC_FILE, JSON.stringify(entry) + "\n", "utf8");
  } catch (error) {
    try {
      console.error("[HADEX_MCP_DIAGNOSTIC_WRITE_FAILED]", error && error.stack ? safeText(error.stack) : safeText(error));
    } catch (_) {}
  }
}

function requestMetadata(sdkContext, args) {
  const mcpRequestId = sdkContext && sdkContext.mcpReq && sdkContext.mcpReq.id;
  const sessionId = sdkContext && sdkContext.sessionId;
  return {
    requestId: mcpRequestId === undefined || mcpRequestId === null ? null : String(mcpRequestId),
    sessionId: sessionId === undefined || sessionId === null ? null : String(sessionId),
    parentRequestId: args && args.parentRequestId ? String(args.parentRequestId) : null
  };
}

function extractErrorDetails(result) {
  const blocks = Array.isArray(result && result.content) ? result.content : [];
  for (const block of blocks) {
    if (!block || block.type !== "text" || typeof block.text !== "string") continue;
    const raw = block.text;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return {
          error_name: parsed.error_name || parsed.name || null,
          error_code: parsed.error_code || parsed.code || null,
          message: safeText(parsed.error || parsed.message || "Tool returned an error result."),
          stack: safeText(parsed.stack || "", 3000)
        };
      }
    } catch {}
    const match = raw.match(/^([A-Z][A-Z0-9_]{2,}):\s*([\s\S]*)$/);
    return {
      error_name: null,
      error_code: match ? match[1] : null,
      message: safeText(match ? match[2] : raw, 1200),
      stack: ""
    };
  }
  return {
    error_name: null,
    error_code: result && result.errorCode ? safeText(result.errorCode, 120) : null,
    message: "Tool returned an error result without a readable diagnostic message.",
    stack: ""
  };
}

export function errorResult(err) {
  const code = err && err.code ? String(err.code) : "";
  const message = err && err.message ? err.message : String(err);
  return {
    isError: true,
    content: [{
      type: "text",
      text: (code ? code + ": " : "") + message
    }]
  };
}

export function wrap(toolName, fn, options = {}) {
  return async (args = {}, sdkContext = {}) => {
    const startedAt = Date.now();
    const request = requestMetadata(sdkContext, args);
    let projectContext = null;

    if (!options.allowBootstrap) {
      try {
        projectContext = requestContextManager.resolveChatProjectContext(args, sdkContext, toolName);
      } catch (err) {
        await runWithDiagnosticContext({
          ...request,
          chatContextId: args && args.chatContextId ? String(args.chatContextId) : null,
          projectContextId: args && args.projectContextId ? String(args.projectContextId) : null,
          projectId: args && args.projectId ? String(args.projectId) : null
        }, async () => {
          logMcpDiagnostic("tool_execution_failed", {
            tool: toolName,
            duration_ms: Date.now() - startedAt,
            error_name: String(err && err.name || "Error"),
            error_code: String(err && err.code || "CHAT_PROJECT_CONTEXT_INVALID"),
            message: safeText(err && err.message || err),
            stack: safeText(err && err.stack || "", 3000)
          });
        });
        return errorResult(err);
      }
    }

    const correlation = {
      ...request,
      chatContextId: projectContext ? projectContext.chatContextId : null,
      projectContextId: projectContext ? projectContext.projectContextId : null,
      projectId: projectContext ? projectContext.projectId : null,
      projectRoot: projectContext ? projectContext.projectRootRelative : null
    };

    return runWithDiagnosticContext(correlation, async () => {
      logMcpDiagnostic("tool_request_received", { tool: toolName });
      try {
        const result = await fn(args, sdkContext, projectContext);
        const durationMs = Date.now() - startedAt;

        if (result && result.isError === true) {
          logMcpDiagnostic("tool_execution_error_result", {
            tool: toolName,
            duration_ms: durationMs,
            ...extractErrorDetails(result)
          });
          return result;
        }

        logMcpDiagnostic("tool_execution_success", {
          tool: toolName,
          duration_ms: durationMs
        });

        if (typeof result === "string") {
          return { content: [{ type: "text", text: result }] };
        }
        return result;
      } catch (err) {
        logMcpDiagnostic("tool_execution_failed", {
          tool: toolName,
          duration_ms: Date.now() - startedAt,
          error_name: String(err && err.name || "Error"),
          error_code: String(err && (err.code || err.cause && err.cause.code) || ""),
          message: safeText(err && err.message || err),
          stack: safeText(err && err.stack || "", 3000)
        });
        console.error("[tool error] " + safeText(err && err.stack ? err.stack : err, 3000));
        return errorResult(err);
      }
    });
  };
}

export { SERVER_INSTANCE_ID };
