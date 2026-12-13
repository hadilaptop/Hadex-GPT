import fs from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { getRoot } from "./workspace.js";
import { resolveProjectPath } from "./path-resolver.js";

const DEFAULT_CONTEXT_TTL_MS = 12 * 60 * 60 * 1000;
const DEFAULT_PERMIT_TTL_MS = 5 * 60 * 1000;

function codedError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function getSessionId(sdkContext) {
  const value = sdkContext && sdkContext.sessionId;
  return value === undefined || value === null || value === "" ? null : String(value);
}

function ensureSession(record, sdkContext) {
  const incoming = getSessionId(sdkContext);
  if (record.sessionId && incoming && record.sessionId !== incoming) {
    throw codedError(
      "CHAT_CONTEXT_SESSION_MISMATCH",
      "The supplied chat context belongs to a different MCP session. Start a new Hadex chat context."
    );
  }
  if (!record.sessionId && incoming) record.sessionId = incoming;
}

function isWithin(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === "" ||
    (relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative));
}

function stableProjectId(canonicalRoot) {
  const normalized = path.resolve(canonicalRoot).replace(/\\/g, "/").toLowerCase();
  return "prj_" + createHash("sha256").update(normalized).digest("hex").slice(0, 16);
}

export function createRequestContextManager(options = {}) {
  const getWorkspaceRoot = options.getWorkspaceRoot || getRoot;
  const contextTtlMs = Number.isFinite(options.contextTtlMs)
    ? options.contextTtlMs
    : DEFAULT_CONTEXT_TTL_MS;
  const permitTtlMs = Number.isFinite(options.permitTtlMs)
    ? options.permitTtlMs
    : DEFAULT_PERMIT_TTL_MS;

  const chats = new Map();
  const projectContexts = new Map();
  const permits = new Map();

  function pruneExpired(now = Date.now()) {
    for (const [projectContextId, context] of projectContexts) {
      if (now - context.lastUsedAt > contextTtlMs) {
        projectContexts.delete(projectContextId);
        const chat = chats.get(context.chatContextId);
        if (chat) chat.projectContextIds.delete(projectContextId);
      }
    }
    for (const [chatContextId, chat] of chats) {
      if (chat.projectContextIds.size === 0 || now - chat.lastUsedAt > contextTtlMs) {
        for (const projectContextId of chat.projectContextIds) {
          projectContexts.delete(projectContextId);
        }
        chats.delete(chatContextId);
      }
    }
    for (const [token, permit] of permits) {
      if (now > permit.expiresAt) permits.delete(token);
    }
  }

  async function beginChatContext(args, sdkContext = {}) {
    pruneExpired();
    if (!args || typeof args.projectRoot !== "string" || !args.projectRoot.trim()) {
      throw codedError("PROJECT_ROOT_REQUIRED", "begin_chat_context requires a projectRoot inside the active workspace.");
    }

    const workspaceRoot = await fs.realpath(await getWorkspaceRoot());
    const requestedRoot = await resolveProjectPath(args.projectRoot, workspaceRoot, workspaceRoot);
    const canonicalProjectRoot = await fs.realpath(requestedRoot);
    const stat = await fs.stat(canonicalProjectRoot);

    if (!stat.isDirectory()) {
      throw codedError("PROJECT_ROOT_NOT_DIRECTORY", "The selected projectRoot is not a directory.");
    }
    if (!isWithin(workspaceRoot, canonicalProjectRoot)) {
      throw codedError("PROJECT_ROOT_OUTSIDE_WORKSPACE", "The selected projectRoot is outside the active workspace.");
    }

    const sessionId = getSessionId(sdkContext);
    let chatContextId = args.chatContextId ? String(args.chatContextId) : null;
    let chat;

    if (chatContextId) {
      chat = chats.get(chatContextId);
      if (!chat) {
        throw codedError("CHAT_CONTEXT_NOT_FOUND", "The supplied chatContextId is unknown or expired. Start a new chat context without chatContextId.");
      }
      ensureSession(chat, sdkContext);
    } else {
      chatContextId = "chat_" + randomUUID();
      chat = {
        chatContextId,
        sessionId,
        createdAt: Date.now(),
        lastUsedAt: Date.now(),
        projectContextIds: new Set()
      };
      chats.set(chatContextId, chat);
    }

    const projectContextId = "pctx_" + randomUUID();
    const projectId = stableProjectId(canonicalProjectRoot);
    const projectRootRelative = path.relative(workspaceRoot, canonicalProjectRoot).split(path.sep).join("/") || ".";

    const context = {
      chatContextId,
      projectContextId,
      projectId,
      projectRoot: canonicalProjectRoot,
      projectRootRelative,
      workspaceRoot,
      sessionId: sessionId || chat.sessionId || null,
      createdAt: Date.now(),
      lastUsedAt: Date.now()
    };

    chat.projectContextIds.add(projectContextId);
    chat.lastUsedAt = Date.now();
    projectContexts.set(projectContextId, context);

    return {
      chatContextId,
      projectContextId,
      projectId,
      projectRoot: projectRootRelative,
      sessionId: context.sessionId,
      expiresInMs: contextTtlMs
    };
  }

  function resolveChatProjectContext(args, sdkContext = {}, toolName = "") {
    pruneExpired();
    const projectContextId = args && String(args.projectContextId || "");

    if (!projectContextId) {
      throw codedError(
        "PROJECT_CONTEXT_ID_REQUIRED",
        "This tool requires the projectContextId returned by begin_chat_context."
      );
    }

    // projectContextId is the single authoritative lookup key. The chat and
    // stable project identifiers are derived from the server-owned record so
    // stale or mixed client-side copies can never produce a false mismatch.
    const context = projectContexts.get(projectContextId);
    const chat = context && chats.get(context.chatContextId);

    if (!chat || !context || !chat.projectContextIds.has(projectContextId)) {
      throw codedError("CHAT_PROJECT_CONTEXT_NOT_FOUND", "The project context is unknown or expired. Call begin_chat_context again.");
    }

    ensureSession(chat, sdkContext);
    ensureSession(context, sdkContext);
    chat.lastUsedAt = Date.now();
    context.lastUsedAt = Date.now();

    // A permit is valid for the next operation in this same project context only.
    // Activity in another chat or project does not invalidate it.
    if (toolName && toolName !== "read_file") {
      for (const [token, permit] of permits) {
        if (permit.chatContextId === context.chatContextId && permit.projectContextId === projectContextId) {
          permits.delete(token);
        }
      }
    }

    return context;
  }

  function issueGlobalSkillPermit(context, issuingRequestId) {
    for (const [token, existing] of permits) {
      if (existing.chatContextId === context.chatContextId && existing.projectContextId === context.projectContextId) {
        permits.delete(token);
      }
    }

    const token = "gsp_" + randomUUID();
    const now = Date.now();
    permits.set(token, {
      token,
      chatContextId: context.chatContextId,
      projectContextId: context.projectContextId,
      projectId: context.projectId,
      sessionId: context.sessionId || null,
      issuingRequestId: issuingRequestId || null,
      createdAt: now,
      expiresAt: now + permitTtlMs
    });
    return { token, expiresInMs: permitTtlMs };
  }

  function consumeGlobalSkillPermit(args, context, sdkContext = {}) {
    pruneExpired();
    const token = args && String(args.permitToken || "");
    if (!token) {
      throw codedError("READ_FILE_BLOCKED", "A one-use Global Skill permit is required. Call read_global_skill for this chat and project immediately before read_file.");
    }

    const permit = permits.get(token);
    if (!permit) {
      throw codedError("READ_FILE_BLOCKED", "The Global Skill permit is missing, expired, or already used. Call read_global_skill again before read_file.");
    }

    const incomingSessionId = getSessionId(sdkContext);
    const expectedSessionId = permit.sessionId || context.sessionId || null;
    const matches = permit.chatContextId === context.chatContextId &&
      permit.projectContextId === context.projectContextId &&
      permit.projectId === context.projectId &&
      (!expectedSessionId || !incomingSessionId || expectedSessionId === incomingSessionId);

    if (!matches) {
      throw codedError("READ_FILE_BLOCKED", "The Global Skill permit belongs to a different chat, project, or MCP session. No file was read.");
    }

    permits.delete(token);
    return {
      issuingRequestId: permit.issuingRequestId,
      permitCreatedAt: permit.createdAt
    };
  }

  return {
    beginChatContext,
    resolveChatProjectContext,
    issueGlobalSkillPermit,
    consumeGlobalSkillPermit,
    getStats() {
      pruneExpired();
      return {
        activeChats: chats.size,
        activeProjectContexts: projectContexts.size,
        activePermits: permits.size
      };
    }
  };
}

export const requestContextManager = createRequestContextManager();
