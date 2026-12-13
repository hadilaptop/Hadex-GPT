import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { getRoot } from "../core/workspace.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, "..");

function createRpcClient(child) {
  let nextId = 0;
  let buffer = "";
  let stderr = "";
  const pending = new Map();

  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    buffer += chunk;
    while (true) {
      const newline = buffer.indexOf("\n");
      if (newline < 0) break;
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line) continue;
      let message;
      try { message = JSON.parse(line); } catch { continue; }
      if (message.id !== undefined && pending.has(String(message.id))) {
        const entry = pending.get(String(message.id));
        pending.delete(String(message.id));
        clearTimeout(entry.timer);
        if (message.error) entry.reject(new Error(JSON.stringify(message.error) + "\n" + stderr));
        else entry.resolve(message.result);
      }
    }
  });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  child.on("exit", (code, signal) => {
    for (const entry of pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(new Error("MCP server exited (" + code + ", " + signal + "). " + stderr));
    }
    pending.clear();
  });

  function rpc(method, params, timeoutMs = 15000) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(String(id));
        reject(new Error("MCP request timed out: " + method + ". " + stderr));
      }, timeoutMs);
      pending.set(String(id), { resolve, reject, timer });
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });
  }

  function notify(method, params = {}) {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params }) + "\n");
  }

  return { rpc, notify };
}

function textOf(result) {
  return (Array.isArray(result && result.content) ? result.content : [])
    .filter((block) => block && block.type === "text")
    .map((block) => block.text || "")
    .join("\n");
}

function parsePermit(result) {
  const block = (result.content || []).find((item) =>
    item && item.type === "text" && String(item.text || "").startsWith("HADEX_READ_FILE_PERMIT\n")
  );
  assert.ok(block, "read_global_skill must return a one-use permit block");
  return JSON.parse(block.text.slice("HADEX_READ_FILE_PERMIT\n".length));
}

test("one MCP server isolates ten concurrent chat contexts and their project read permits", { timeout: 45000 }, async (t) => {
  const workspaceRoot = await getRoot();
  const tempParent = path.join(projectRoot, ".hadex-temp");
  await fs.mkdir(tempParent, { recursive: true });
  const tempRoot = await fs.mkdtemp(path.join(tempParent, "mcp-chat-integration-"));
  const serverDirectory = path.join(tempRoot, "server");
  const projectA = path.join(tempRoot, "project-a");
  const projectB = path.join(tempRoot, "project-b");
  await fs.mkdir(serverDirectory, { recursive: true });
  await fs.mkdir(projectA, { recursive: true });
  await fs.mkdir(projectB, { recursive: true });
  await fs.writeFile(path.join(projectA, "marker.txt"), "PROJECT_A_MARKER", "utf8");
  await fs.writeFile(path.join(projectB, "marker.txt"), "PROJECT_B_MARKER", "utf8");

  await fs.copyFile(path.join(projectRoot, "server.js"), path.join(serverDirectory, "server.js"));
  await fs.cp(path.join(projectRoot, "core"), path.join(serverDirectory, "core"), { recursive: true });

  const child = spawn(process.execPath, [path.join(serverDirectory, "server.js")], {
    cwd: serverDirectory,
    windowsHide: true,
    stdio: ["pipe", "pipe", "pipe"]
  });
  const client = createRpcClient(child);

  t.after(async () => {
    if (child.exitCode === null && !child.killed) {
      child.kill();
      await Promise.race([
        new Promise((resolve) => child.once("exit", resolve)),
        new Promise((resolve) => setTimeout(resolve, 4000))
      ]);
    }
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  const initialized = await client.rpc("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "hadex-concurrency-test", version: "1.0.0" }
  });
  assert.ok(initialized && initialized.serverInfo);
  client.notify("notifications/initialized");

  const relativeA = path.relative(workspaceRoot, projectA).split(path.sep).join("/");
  const relativeB = path.relative(workspaceRoot, projectB).split(path.sep).join("/");

  const contexts = await Promise.all(
    Array.from({ length: 10 }, (_, index) =>
      client.rpc("tools/call", {
        name: "begin_chat_context",
        arguments: { projectRoot: index % 2 === 0 ? relativeA : relativeB }
      })
    )
  );

  const parsedContexts = contexts.map((result) => JSON.parse(textOf(result)));
  assert.equal(new Set(parsedContexts.map((item) => item.chatContextId)).size, 10);
  assert.equal(new Set(parsedContexts.map((item) => item.projectContextId)).size, 10);
  assert.equal(new Set(parsedContexts.map((item) => item.projectId)).size, 2);

  const skillResults = await Promise.all(parsedContexts.map((context, index) =>
    client.rpc("tools/call", {
      name: "read_global_skill",
      arguments: index === 0
        ? {
            projectContextId: context.projectContextId,
            chatContextId: parsedContexts[1].chatContextId,
            projectId: parsedContexts[1].projectId
          }
        : { projectContextId: context.projectContextId }
    })
  ));
  const permits = skillResults.map(parsePermit);

  const fileResults = await Promise.all(parsedContexts.map((context, index) =>
    client.rpc("tools/call", {
      name: "read_file",
      arguments: {
        projectContextId: context.projectContextId,
        path: "marker.txt",
        permitToken: permits[index].permitToken,
        parentRequestId: permits[index].issuingRequestId
      }
    })
  ));

  for (let index = 0; index < fileResults.length; index += 1) {
    assert.equal(fileResults[index].isError, undefined);
    assert.ok(textOf(fileResults[index]).includes(index % 2 === 0 ? "PROJECT_A_MARKER" : "PROJECT_B_MARKER"));
  }

  const crossContextPermit = await client.rpc("tools/call", {
    name: "read_global_skill",
    arguments: {
      projectContextId: parsedContexts[0].projectContextId
    }
  });
  const retainedPermit = parsePermit(crossContextPermit);

  const crossAttempt = await client.rpc("tools/call", {
    name: "read_file",
    arguments: {
      projectContextId: parsedContexts[1].projectContextId,
      path: "marker.txt",
      permitToken: retainedPermit.permitToken
    }
  });
  assert.equal(crossAttempt.isError, true);
  assert.match(textOf(crossAttempt), /READ_FILE_BLOCKED/);

  const rightfulAttempt = await client.rpc("tools/call", {
    name: "read_file",
    arguments: {
      projectContextId: parsedContexts[0].projectContextId,
      path: "marker.txt",
      permitToken: retainedPermit.permitToken,
      parentRequestId: retainedPermit.issuingRequestId
    }
  });
  assert.equal(rightfulAttempt.isError, undefined);
  assert.ok(textOf(rightfulAttempt).includes("PROJECT_A_MARKER"));

  const siblingListing = await client.rpc("tools/call", {
    name: "list_files",
    arguments: {
      projectContextId: parsedContexts[0].projectContextId,
      path: "../project-b"
    }
  });
  assert.equal(siblingListing.isError, undefined);
  assert.ok(textOf(siblingListing).includes("marker.txt"));

  const siblingSkill = await client.rpc("tools/call", {
    name: "read_global_skill",
    arguments: { projectContextId: parsedContexts[0].projectContextId }
  });
  const siblingPermit = parsePermit(siblingSkill);
  const siblingRead = await client.rpc("tools/call", {
    name: "read_file",
    arguments: {
      projectContextId: parsedContexts[0].projectContextId,
      path: "../project-b/marker.txt",
      permitToken: siblingPermit.permitToken,
      parentRequestId: siblingPermit.issuingRequestId
    }
  });
  assert.equal(siblingRead.isError, undefined);
  assert.ok(textOf(siblingRead).includes("PROJECT_B_MARKER"));

  const debugSibling = await client.rpc("tools/call", {
    name: "debug_project",
    arguments: {
      projectContextId: parsedContexts[0].projectContextId,
      command: `"${process.execPath}" -e "process.stdout.write(process.cwd())"`,
      path: "../project-b"
    }
  });
  assert.equal(debugSibling.isError, undefined);
  const debugReport = JSON.parse(textOf(debugSibling));
  assert.equal(debugReport.success, true);
  assert.equal(path.resolve(debugReport.working_directory), projectB);
  assert.ok(debugReport.stdout.includes(projectB));

  const diagnosticPath = path.join(serverDirectory, "logs", "mcp-diagnostic.jsonl");
  const diagnosticLines = (await fs.readFile(diagnosticPath, "utf8")).trim().split(/\r?\n/).filter(Boolean);
  const diagnostics = diagnosticLines.map((line) => JSON.parse(line));
  const successfulReads = diagnostics.filter((event) =>
    event.event === "tool_execution_success" && event.tool === "read_file"
  );
  assert.equal(successfulReads.length, 12);
  assert.ok(successfulReads.every((event) =>
    event.requestId && event.chatContextId && event.projectContextId && event.projectId && event.serverInstanceId
  ));

  const permitFailures = diagnostics.filter((event) =>
    event.event === "tool_execution_failed" && event.error_code === "READ_FILE_BLOCKED"
  );
  assert.equal(permitFailures.length, 1);
  assert.equal(permitFailures[0].chatContextId, parsedContexts[1].chatContextId);

  const permitLinks = diagnostics.filter((event) => event.event === "global_skill_permit_consumed");
  assert.equal(permitLinks.length, 12);
  assert.ok(permitLinks.every((event) => event.permitIssuedByRequestId));

  const serializedDiagnostics = JSON.stringify(diagnostics);
  assert.ok(!serializedDiagnostics.includes("PROJECT_A_MARKER"));
  assert.ok(!serializedDiagnostics.includes("PROJECT_B_MARKER"));
});
