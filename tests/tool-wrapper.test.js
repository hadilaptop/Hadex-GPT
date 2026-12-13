import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDiagnosticEntry,
  runWithDiagnosticContext,
  sanitizeDiagnosticValue
} from "../core/tool-wrapper.js";

test("diagnostic correlation survives asynchronous nested operations", async () => {
  const entry = await runWithDiagnosticContext({
    requestId: "mcp-req-42",
    parentRequestId: "mcp-req-41",
    sessionId: "session-7",
    chatContextId: "chat-7",
    projectContextId: "project-context-7",
    projectId: "project-7",
    projectRoot: "apps/project-7"
  }, async () => {
    await Promise.resolve();
    await new Promise((resolve) => setImmediate(resolve));
    return buildDiagnosticEntry("tool_execution_success", { tool: "read_file" });
  });

  assert.equal(entry.requestId, "mcp-req-42");
  assert.equal(entry.parentRequestId, "mcp-req-41");
  assert.equal(entry.sessionId, "session-7");
  assert.equal(entry.chatContextId, "chat-7");
  assert.equal(entry.projectContextId, "project-context-7");
  assert.equal(entry.projectId, "project-7");
  assert.equal(entry.projectRoot, "apps/project-7");
  assert.equal(entry.tool, "read_file");
  assert.ok(entry.serverInstanceId);
  assert.ok(entry.pid);
});

test("diagnostic sanitizer redacts private payloads, secrets, paths, and command text", () => {
  const command = "npm test --token=private-command-token";
  const safe = sanitizeDiagnosticValue({
    content: "private file contents",
    base64: "A".repeat(300),
    prompt: "private prompt",
    stdout: "private command output",
    command,
    message: "api_key=very-secret E:\\private\\project\\file.txt"
  });

  const serialized = JSON.stringify(safe);
  assert.equal(safe.content, "[REDACTED]");
  assert.equal(safe.base64, "[REDACTED]");
  assert.equal(safe.prompt, "[REDACTED]");
  assert.equal(safe.stdout, "[REDACTED]");
  assert.equal(safe.command.redacted, true);
  assert.equal(safe.command.length, command.length);
  assert.ok(safe.command.sha256);
  assert.ok(!serialized.includes("private file contents"));
  assert.ok(!serialized.includes("private-command-token"));
  assert.ok(!serialized.includes("very-secret"));
  assert.ok(!serialized.includes("E:\\private\\project"));
  assert.ok(serialized.includes("[REDACTED]"));
});
