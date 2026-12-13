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

function createClient(child) {
  let nextId = 0;
  let buffer = "";
  const pending = new Map();
  child.stdout.setEncoding("utf8");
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
        if (message.error) entry.reject(new Error(JSON.stringify(message.error)));
        else entry.resolve(message.result);
      }
    }
  });

  function rpc(method, params) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(String(id));
        reject(new Error("Timed out: " + method));
      }, 15000);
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
  return (result?.content || []).filter((item) => item.type === "text").map((item) => item.text || "").join("\n");
}

test("MCP exposes edit_file and applies an exact project-scoped replacement", { timeout: 30000 }, async (t) => {
  const workspaceRoot = await getRoot();
  const tempParent = path.join(projectRoot, ".hadex-temp");
  await fs.mkdir(tempParent, { recursive: true });
  const tempRoot = await fs.mkdtemp(path.join(tempParent, "mcp-edit-file-"));
  const serverDirectory = path.join(tempRoot, "server");
  const selectedProject = path.join(tempRoot, "selected-project");
  await fs.mkdir(serverDirectory, { recursive: true });
  await fs.mkdir(selectedProject, { recursive: true });
  await fs.writeFile(path.join(selectedProject, "sample.js"), "const total = 10;\n", "utf8");
  await fs.copyFile(path.join(projectRoot, "server.js"), path.join(serverDirectory, "server.js"));
  await fs.cp(path.join(projectRoot, "core"), path.join(serverDirectory, "core"), { recursive: true });

  const child = spawn(process.execPath, [path.join(serverDirectory, "server.js")], {
    cwd: serverDirectory,
    windowsHide: true,
    stdio: ["pipe", "pipe", "pipe"]
  });
  const client = createClient(child);

  t.after(async () => {
    if (child.exitCode === null && !child.killed) {
      child.kill();
      await Promise.race([
        new Promise((resolve) => child.once("exit", resolve)),
        new Promise((resolve) => setTimeout(resolve, 3000))
      ]);
    }
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  const initialized = await client.rpc("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "hadex-edit-file-test", version: "1.0.0" }
  });
  assert.ok(initialized?.serverInfo);
  client.notify("notifications/initialized");

  const listed = await client.rpc("tools/list", {});
  assert.ok(listed.tools.some((tool) => tool.name === "edit_file"));

  const projectRootRelative = path.relative(workspaceRoot, selectedProject).split(path.sep).join("/");
  const contextResult = await client.rpc("tools/call", {
    name: "begin_chat_context",
    arguments: { projectRoot: projectRootRelative }
  });
  const context = JSON.parse(textOf(contextResult));

  const edited = await client.rpc("tools/call", {
    name: "edit_file",
    arguments: {
      chatContextId: context.chatContextId,
      projectContextId: context.projectContextId,
      projectId: context.projectId,
      path: "sample.js",
      oldText: "const total = 10;",
      newText: "const total = 11;"
    }
  });

  assert.equal(edited.isError, undefined);
  assert.match(textOf(edited), /File edited and verified/);
  assert.equal(await fs.readFile(path.join(selectedProject, "sample.js"), "utf8"), "const total = 11;\n");
});
