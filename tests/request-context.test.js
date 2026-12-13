import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRequestContextManager } from "../core/request-context.js";
import { getProjectPath, resolveProjectPath } from "../core/path-resolver.js";

async function createWorkspace(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "hadex-context-test-"));
  const projectA = path.join(root, "project-a");
  const projectB = path.join(root, "project-b");
  await fs.mkdir(projectA, { recursive: true });
  await fs.mkdir(projectB, { recursive: true });
  await fs.writeFile(path.join(projectA, "a.txt"), "A", "utf8");
  await fs.writeFile(path.join(projectB, "b.txt"), "B", "utf8");
  t.after(async () => fs.rm(root, { recursive: true, force: true }));
  return { root, projectA, projectB };
}

function contextArgs(context) {
  return {
    projectContextId: context.projectContextId
  };
}

test("projectContextId is authoritative and stale legacy identifiers are ignored", async (t) => {
  const workspace = await createWorkspace(t);
  const manager = createRequestContextManager({
    getWorkspaceRoot: async () => workspace.root,
    contextTtlMs: 60_000
  });

  const contextA = await manager.beginChatContext({ projectRoot: "project-a" }, {});
  const contextB = await manager.beginChatContext({ projectRoot: "project-b" }, {});

  const resolved = manager.resolveChatProjectContext({
    projectContextId: contextA.projectContextId,
    chatContextId: contextB.chatContextId,
    projectId: contextB.projectId
  }, {}, "list_files");

  assert.equal(resolved.projectRoot, workspace.projectA);
  assert.equal(resolved.chatContextId, contextA.chatContextId);
  assert.equal(resolved.projectId, contextA.projectId);
});

test("ten concurrent chats retain independent chat and project contexts", async (t) => {
  const workspace = await createWorkspace(t);
  const manager = createRequestContextManager({
    getWorkspaceRoot: async () => workspace.root,
    contextTtlMs: 60_000,
    permitTtlMs: 60_000
  });

  const contexts = await Promise.all(
    Array.from({ length: 10 }, (_, index) =>
      manager.beginChatContext(
        { projectRoot: index % 2 === 0 ? "project-a" : "project-b" },
        { sessionId: "shared-stdio-session" }
      )
    )
  );

  assert.equal(new Set(contexts.map((item) => item.chatContextId)).size, 10);
  assert.equal(new Set(contexts.map((item) => item.projectContextId)).size, 10);
  assert.equal(new Set(contexts.map((item) => item.projectId)).size, 2);

  for (let index = 0; index < contexts.length; index += 1) {
    const resolved = manager.resolveChatProjectContext(
      contextArgs(contexts[index]),
      { sessionId: "shared-stdio-session" },
      "list_files"
    );
    assert.equal(
      resolved.projectRoot,
      index % 2 === 0 ? workspace.projectA : workspace.projectB
    );
  }

  assert.deepEqual(manager.getStats(), {
    activeChats: 10,
    activeProjectContexts: 10,
    activePermits: 0
  });
});

test("one chat can register multiple projects without mixing their project contexts", async (t) => {
  const workspace = await createWorkspace(t);
  const manager = createRequestContextManager({
    getWorkspaceRoot: async () => workspace.root,
    contextTtlMs: 60_000
  });

  const firstProject = await manager.beginChatContext(
    { projectRoot: "project-a" },
    { sessionId: "same-chat-session" }
  );
  const secondProject = await manager.beginChatContext(
    { projectRoot: "project-b", chatContextId: firstProject.chatContextId },
    { sessionId: "same-chat-session" }
  );

  assert.equal(firstProject.chatContextId, secondProject.chatContextId);
  assert.notEqual(firstProject.projectContextId, secondProject.projectContextId);
  assert.notEqual(firstProject.projectId, secondProject.projectId);

  assert.equal(
    manager.resolveChatProjectContext(contextArgs(firstProject), { sessionId: "same-chat-session" }, "list_files").projectRoot,
    workspace.projectA
  );
  assert.equal(
    manager.resolveChatProjectContext(contextArgs(secondProject), { sessionId: "same-chat-session" }, "list_files").projectRoot,
    workspace.projectB
  );
});

test("one-use Global Skill permits cannot cross chats or projects", async (t) => {
  const workspace = await createWorkspace(t);
  const manager = createRequestContextManager({
    getWorkspaceRoot: async () => workspace.root,
    contextTtlMs: 60_000,
    permitTtlMs: 60_000
  });

  const contextA = await manager.beginChatContext(
    { projectRoot: "project-a" },
    { sessionId: "shared-session" }
  );
  const contextB = await manager.beginChatContext(
    { projectRoot: "project-b" },
    { sessionId: "shared-session" }
  );

  const permitA = manager.issueGlobalSkillPermit(
    manager.resolveChatProjectContext(contextArgs(contextA), { sessionId: "shared-session" }, "read_global_skill"),
    "mcp-read-skill-A"
  );
  const permitB = manager.issueGlobalSkillPermit(
    manager.resolveChatProjectContext(contextArgs(contextB), { sessionId: "shared-session" }, "read_global_skill"),
    "mcp-read-skill-B"
  );

  const resolvedA = manager.resolveChatProjectContext(contextArgs(contextA), { sessionId: "shared-session" }, "read_file");
  const resolvedB = manager.resolveChatProjectContext(contextArgs(contextB), { sessionId: "shared-session" }, "read_file");

  assert.throws(
    () => manager.consumeGlobalSkillPermit({ permitToken: permitA.token }, resolvedB, { sessionId: "shared-session" }),
    (error) => error.code === "READ_FILE_BLOCKED"
  );

  const consumedA = manager.consumeGlobalSkillPermit(
    { permitToken: permitA.token },
    resolvedA,
    { sessionId: "shared-session" }
  );
  assert.equal(consumedA.issuingRequestId, "mcp-read-skill-A");

  assert.throws(
    () => manager.consumeGlobalSkillPermit({ permitToken: permitA.token }, resolvedA, { sessionId: "shared-session" }),
    (error) => error.code === "READ_FILE_BLOCKED"
  );

  const consumedB = manager.consumeGlobalSkillPermit(
    { permitToken: permitB.token },
    resolvedB,
    { sessionId: "shared-session" }
  );
  assert.equal(consumedB.issuingRequestId, "mcp-read-skill-B");
});

test("an intervening tool call invalidates only its own project's permit", async (t) => {
  const workspace = await createWorkspace(t);
  const manager = createRequestContextManager({
    getWorkspaceRoot: async () => workspace.root,
    contextTtlMs: 60_000,
    permitTtlMs: 60_000
  });

  const context = await manager.beginChatContext({ projectRoot: "project-a" }, {});
  const resolvedForSkill = manager.resolveChatProjectContext(contextArgs(context), {}, "read_global_skill");
  const permit = manager.issueGlobalSkillPermit(resolvedForSkill, "skill-read-1");

  manager.resolveChatProjectContext(contextArgs(context), {}, "list_files");

  const resolvedForFile = manager.resolveChatProjectContext(contextArgs(context), {}, "read_file");
  assert.throws(
    () => manager.consumeGlobalSkillPermit({ permitToken: permit.token }, resolvedForFile, {}),
    (error) => error.code === "READ_FILE_BLOCKED"
  );
});

test("MCP session mismatch is rejected", async (t) => {
  const workspace = await createWorkspace(t);
  const manager = createRequestContextManager({
    getWorkspaceRoot: async () => workspace.root,
    contextTtlMs: 60_000
  });

  const context = await manager.beginChatContext(
    { projectRoot: "project-a" },
    { sessionId: "session-one" }
  );

  assert.throws(
    () => manager.resolveChatProjectContext(contextArgs(context), { sessionId: "session-two" }, "list_files"),
    (error) => error.code === "CHAT_CONTEXT_SESSION_MISMATCH"
  );
});

test("project-relative and absolute file paths may reach anywhere inside the workspace", async (t) => {
  const workspace = await createWorkspace(t);

  const sibling = await resolveProjectPath("../project-b/b.txt", workspace.projectA, workspace.root);
  assert.equal(sibling, path.join(workspace.projectB, "b.txt"));

  const absolute = await resolveProjectPath(
    path.join(workspace.projectB, "b.txt"),
    workspace.projectA,
    workspace.root
  );
  assert.equal(absolute, path.join(workspace.projectB, "b.txt"));

  const outsideCandidate = path.join(path.dirname(workspace.root), "outside-workspace.txt");
  const outsideRelative = path.relative(workspace.projectA, outsideCandidate);
  await assert.rejects(
    () => resolveProjectPath(outsideRelative, workspace.projectA, workspace.root),
    (error) => error.code === "PROJECT_PATH_OUTSIDE_WORKSPACE"
  );

  const local = await resolveProjectPath("a.txt", workspace.projectA, workspace.root);
  assert.equal(local, path.join(workspace.projectA, "a.txt"));

  const debugWorkingDirectory = await getProjectPath(".", workspace.projectA);
  assert.equal(debugWorkingDirectory, workspace.projectA);
  await assert.rejects(
    () => getProjectPath("../project-b", workspace.projectA),
    (error) => error.code === "PROJECT_PATH_OUTSIDE_WORKSPACE"
  );
});

test("symbolic links may target another workspace project but cannot escape the workspace", async (t) => {
  const workspace = await createWorkspace(t);
  const insideLink = path.join(workspace.projectA, "sibling-link");
  const outsideRoot = await fs.mkdtemp(path.join(path.dirname(workspace.root), "hadex-outside-"));
  const outsideLink = path.join(workspace.projectA, "outside-link");
  const danglingLink = path.join(workspace.projectA, "dangling-outside-link");
  t.after(async () => fs.rm(outsideRoot, { recursive: true, force: true }));

  const linkType = process.platform === "win32" ? "junction" : "dir";
  try {
    await fs.symlink(workspace.projectB, insideLink, linkType);
    await fs.symlink(outsideRoot, outsideLink, linkType);
    await fs.symlink(path.join(outsideRoot, "not-created.txt"), danglingLink, "file");
  } catch (error) {
    if (["EPERM", "EACCES", "ENOTSUP"].includes(error.code)) {
      t.skip("Directory symbolic links are unavailable in this environment.");
      return;
    }
    throw error;
  }

  const allowed = await resolveProjectPath("sibling-link/b.txt", workspace.projectA, workspace.root);
  assert.equal(allowed, path.join(workspace.projectB, "b.txt"));

  await assert.rejects(
    () => resolveProjectPath("outside-link/missing.txt", workspace.projectA, workspace.root),
    (error) => error.code === "PROJECT_PATH_SYMLINK_ESCAPE"
  );
  await assert.rejects(
    () => resolveProjectPath("dangling-outside-link", workspace.projectA, workspace.root),
    (error) => error.code === "PROJECT_PATH_SYMLINK_ESCAPE"
  );
});
