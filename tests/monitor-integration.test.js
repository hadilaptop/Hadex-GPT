import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const monitorSource = path.resolve(here, "../../../../Hadex-Development/monitor/index.mjs");

async function waitFor(predicate, timeoutMs = 12000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const value = await predicate();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Timed out waiting for monitor integration condition.");
}

function makeEvent({ chatContextId, projectContextId, projectId, requestId, time = new Date().toISOString() }) {
  return {
    time,
    pid: process.pid,
    serverInstanceId: "srv_monitor_test",
    requestId,
    sessionId: "session_shared",
    chatContextId,
    projectContextId,
    projectId,
    projectRoot: projectId.toLowerCase(),
    event: "tool_execution_error_result",
    tool: "read_file",
    error_name: null,
    error_code: "READ_FILE_BLOCKED",
    message: "Global Skill permit belongs to a different project.",
    stack: ""
  };
}

async function readIssues(directory) {
  const files = await fs.readdir(directory);
  const results = [];
  for (const file of files.filter((name) => name.endsWith(".json"))) {
    results.push(JSON.parse(await fs.readFile(path.join(directory, file), "utf8")));
  }
  return results;
}

test("monitor preserves request/chat identity and separates identical errors by project", { timeout: 25000 }, async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "hadex-monitor-test-"));
  const monitorDirectory = path.join(root, "monitor");
  const dataDirectory = path.join(root, "data");
  const diagnosticFile = path.join(root, "mcp-diagnostic.jsonl");
  const alertFile = path.join(root, "development-alerts.jsonl");
  const scriptFile = path.join(monitorDirectory, "index.mjs");

  await fs.mkdir(monitorDirectory, { recursive: true });
  await fs.mkdir(dataDirectory, { recursive: true });
  await fs.writeFile(diagnosticFile, "", "utf8");
  await fs.writeFile(alertFile, JSON.stringify({ id: "stale-alert-from-previous-run" }) + "\n", "utf8");
  await fs.writeFile(path.join(root, "development-alerts-reported.json"), JSON.stringify({ reportedIds: ["stale-alert-from-previous-run"] }), "utf8");
  await fs.copyFile(monitorSource, scriptFile);
  await fs.writeFile(path.join(root, "config.json"), JSON.stringify({
    diagnosticFiles: [diagnosticFile],
    alertFile,
    pollIntervalMs: 1000,
    targetProcess: ""
  }), "utf8");

  const child = spawn(process.execPath, [scriptFile], {
    cwd: root,
    windowsHide: true,
    stdio: "ignore"
  });

  t.after(async () => {
    if (child.exitCode === null && !child.killed) {
      child.kill("SIGTERM");
      await Promise.race([
        new Promise((resolve) => child.once("exit", resolve)),
        new Promise((resolve) => setTimeout(resolve, 3000))
      ]);
    }
    await fs.rm(root, { recursive: true, force: true });
  });

  await waitFor(async () => {
    try {
      await fs.access(path.join(dataDirectory, "monitor-state.json"));
      return true;
    } catch {
      return false;
    }
  });

  assert.equal((await fs.readFile(alertFile, "utf8")).trim(), "");
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(root, "development-alerts-reported.json"), "utf8")), { reportedIds: [] });

  const firstEvent = makeEvent({
    chatContextId: "chat_A",
    projectContextId: "pctx_A",
    projectId: "project_A",
    requestId: "1001",
    time: "2026-11-28T14:34:40.277Z"
  });
  await fs.appendFile(diagnosticFile, JSON.stringify(firstEvent) + "\n", "utf8");

  await waitFor(async () => {
    try {
      const alerts = (await fs.readFile(alertFile, "utf8")).trim().split(/\r?\n/).filter(Boolean);
      return alerts.length === 1;
    } catch {
      return false;
    }
  });

  const firstAlert = JSON.parse((await fs.readFile(alertFile, "utf8")).trim());
  assert.equal(firstAlert.timestamp, "2026-11-28T18:04:40.277+03:30");
  assert.equal(Date.parse(firstAlert.timestamp), Date.parse(firstEvent.time));

  const firstIssue = (await readIssues(path.join(dataDirectory, "issues")))[0];
  assert.ok(firstIssue.firstSeen.endsWith("+03:30"));
  assert.equal(firstIssue.lastSeen, firstAlert.timestamp);
  assert.equal(firstIssue.recentEvents[0].time, firstAlert.timestamp);

  const initialState = JSON.parse(await fs.readFile(path.join(dataDirectory, "monitor-state.json"), "utf8"));
  assert.ok(initialState.startedAt.endsWith("+03:30"));
  assert.ok(initialState.lastScanAt.endsWith("+03:30"));
  const initialLogs = (await fs.readFile(path.join(root, "logs", "monitor.log"), "utf8"))
    .trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);
  assert.ok(initialLogs.length > 0);
  assert.ok(initialLogs.every((entry) => entry.time.endsWith("+03:30")));

  await fs.appendFile(diagnosticFile, JSON.stringify(makeEvent({
    chatContextId: "chat_B",
    projectContextId: "pctx_B",
    projectId: "project_A",
    requestId: "1002"
  })) + "\n", "utf8");

  await waitFor(async () => {
    const issues = await readIssues(path.join(dataDirectory, "issues"));
    return issues.length === 1 && issues[0].occurrences === 2;
  });

  const sameProjectIssue = (await readIssues(path.join(dataDirectory, "issues")))[0];
  assert.equal(sameProjectIssue.errorCode, "READ_FILE_BLOCKED");
  assert.deepEqual(
    sameProjectIssue.recentEvents.map((sample) => sample.chatContextId).sort(),
    ["chat_A", "chat_B"]
  );
  assert.deepEqual(
    sameProjectIssue.recentEvents.map((sample) => sample.requestId).sort(),
    ["1001", "1002"]
  );

  await fs.appendFile(diagnosticFile, JSON.stringify(makeEvent({
    chatContextId: "chat_C",
    projectContextId: "pctx_C",
    projectId: "project_B",
    requestId: "2001"
  })) + "\n", "utf8");

  await waitFor(async () => {
    const issues = await readIssues(path.join(dataDirectory, "issues"));
    const alerts = (await fs.readFile(alertFile, "utf8")).trim().split(/\r?\n/).filter(Boolean);
    return issues.length === 2 && alerts.length === 2;
  });

  const allIssues = await readIssues(path.join(dataDirectory, "issues"));
  assert.equal(new Set(allIssues.map((issue) => issue.projectId)).size, 2);

  const alerts = (await fs.readFile(alertFile, "utf8")).trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);
  assert.ok(alerts.every((alert) => alert.requestId && alert.chatContextId && alert.projectId));
  assert.ok(alerts.every((alert) => /\+03:30$/.test(alert.timestamp)));
  assert.ok(alerts.every((alert) => Number.isFinite(Date.parse(alert.timestamp))));
});
