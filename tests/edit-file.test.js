import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { editFile } from "../core/file-editor.js";

async function withTempFile(initialContent, callback) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "hadex-edit-file-"));
  const filePath = path.join(directory, "sample.js");
  await fs.writeFile(filePath, initialContent, "utf8");
  try {
    await callback(filePath);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}

function textOf(result) {
  return result.content.map((item) => item.text || "").join("\n");
}

test("edit_file replaces one exact segment and preserves surrounding CRLF content", async () => {
  await withTempFile("first\r\nconst value = 1;\r\nlast\r\n", async (filePath) => {
    const result = await editFile(filePath, {
      oldText: "const value = 1;",
      newText: "const value = 2;"
    }, "sample.js");

    assert.match(textOf(result), /edited and verified/);
    assert.equal(await fs.readFile(filePath, "utf8"), "first\r\nconst value = 2;\r\nlast\r\n");
  });
});

test("edit_file refuses missing text without changing the file", async () => {
  await withTempFile("alpha\nbeta\n", async (filePath) => {
    await assert.rejects(
      editFile(filePath, { oldText: "missing", newText: "replacement" }, "sample.js"),
      (error) => error.code === "EDIT_TEXT_NOT_FOUND"
    );
    assert.equal(await fs.readFile(filePath, "utf8"), "alpha\nbeta\n");
  });
});

test("edit_file refuses ambiguous matches unless the exact occurrence count is declared", async () => {
  await withTempFile("same\nother\nsame\n", async (filePath) => {
    await assert.rejects(
      editFile(filePath, { oldText: "same", newText: "changed" }, "sample.js"),
      (error) => error.code === "EDIT_AMBIGUOUS_MATCH"
    );
    assert.equal(await fs.readFile(filePath, "utf8"), "same\nother\nsame\n");

    await editFile(filePath, {
      oldText: "same",
      newText: "changed",
      expectedOccurrences: 2
    }, "sample.js");
    assert.equal(await fs.readFile(filePath, "utf8"), "changed\nother\nchanged\n");
  });
});

test("edit_file dry run validates a replacement but never writes it", async () => {
  await withTempFile("const answer = 42;\n", async (filePath) => {
    const result = await editFile(filePath, {
      oldText: "42",
      newText: "43",
      dryRun: true
    }, "sample.js");

    assert.match(textOf(result), /Dry run only/);
    assert.equal(await fs.readFile(filePath, "utf8"), "const answer = 42;\n");
  });
});

test("edit_file rejects invalid arguments and non-regular files", async () => {
  await withTempFile("content", async (filePath) => {
    await assert.rejects(
      editFile(filePath, { oldText: "", newText: "x" }, "sample.js"),
      (error) => error.code === "EDIT_INVALID_OLD_TEXT"
    );
  });

  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "hadex-edit-directory-"));
  try {
    await assert.rejects(
      editFile(directory, { oldText: "x", newText: "y" }, "directory"),
      (error) => error.code === "EDIT_NOT_REGULAR_FILE"
    );
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
