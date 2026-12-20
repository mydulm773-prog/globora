import test from "node:test";
import assert from "node:assert/strict";
import { cleanupUploadedRestorePaths, getStoredFileName, isSafeBackupPath, validateBackupSnapshot } from "./backup-utils.mjs";

const valid = {
  app: "GLOBORA Office",
  schemaVersion: 1,
  userId: "user-123",
  createdAt: "2026-12-20T10:00:00.000Z",
  files: [{ module: "Writer", name: "Notes", content: { text: "Hello" }, created_at: "2026-12-19T10:00:00.000Z" }]
};

test("accepts a valid account-owned backup snapshot", () => {
  assert.equal(validateBackupSnapshot(valid, "user-123"), null);
});

test("rejects another user's backup and unsupported schema", () => {
  assert.match(validateBackupSnapshot(valid, "user-456"), /different account/);
  assert.match(validateBackupSnapshot({ ...valid, schemaVersion: 99 }, "user-123"), /version/);
});

test("rejects duplicate and unsupported modules", () => {
  assert.match(validateBackupSnapshot({ ...valid, files: [...valid.files, ...valid.files] }, "user-123"), /duplicate/);
  assert.match(validateBackupSnapshot({ ...valid, files: [{ ...valid.files[0], module: "Unknown" }] }, "user-123"), /unsupported/);
});

test("rejects malformed rows, invalid content and oversized names", () => {
  assert.match(validateBackupSnapshot({ ...valid, files: [null] }, "user-123"), /entry/);
  assert.match(validateBackupSnapshot({ ...valid, files: [{ ...valid.files[0], content: [] }] }, "user-123"), /content/);
  assert.match(validateBackupSnapshot({ ...valid, files: [{ ...valid.files[0], name: "x".repeat(161) }] }, "user-123"), /name/);
});

test("validates backup paths are confined to the current account folder", () => {
  assert.equal(isSafeBackupPath("user-123/a.globora-backup.json", "user-123"), true);
  assert.equal(isSafeBackupPath("user-456/a.globora-backup.json", "user-123"), false);
  assert.equal(isSafeBackupPath("user-123/../other/a.globora-backup.json", "user-123"), false);
  assert.equal(isSafeBackupPath("user-123/sub/a.globora-backup.json", "user-123"), false);
});

test("strips the generated storage prefix from drive filenames", () => {
  assert.equal(getStoredFileName("1734680000000-123e4567-e89b-12d3-a456-426614174000-report.docx"), "report.docx");
  assert.equal(getStoredFileName("report.docx"), "report.docx");
});


test("accepts a well-formed binary Drive file in a backup", () => {
  const snapshot = { ...valid, binaryFiles: [{ name: "123-report.pdf", originalName: "report.pdf", contentType: "application/pdf", base64: "SGk=", size: 2 }] };
  assert.equal(validateBackupSnapshot(snapshot, "user-123"), null);
});

test("rejects unsafe paths and mismatched binary sizes", () => {
  const unsafe = { ...valid, binaryFiles: [{ name: "../escape", originalName: "x", contentType: "text/plain", base64: "SGk=", size: 2 }] };
  const wrongSize = { ...valid, binaryFiles: [{ name: "safe.txt", originalName: "safe.txt", contentType: "text/plain", base64: "SGk=", size: 3 }] };
  assert.match(validateBackupSnapshot(unsafe, "user-123"), /unsafe/);
  assert.match(validateBackupSnapshot(wrongSize, "user-123"), /size/);
});

test("rejects a binary Drive file above the 50 MB per-file cap", () => {
  const snapshot = { ...valid, binaryFiles: [{ name: "large.bin", originalName: "large.bin", contentType: "application/octet-stream", base64: "SGk=", size: 50 * 1024 * 1024 + 1 }] };
  assert.match(validateBackupSnapshot(snapshot, "user-123"), /50 MB/);
});

test("rejects Windows-style traversal paths in binary backup entries", () => {
  const snapshot = { ...valid, binaryFiles: [{ name: "..\\\\outside.bin", originalName: "outside.bin", contentType: "application/octet-stream", base64: "SGk=", size: 2 }] };
  assert.match(validateBackupSnapshot(snapshot, "user-123"), /unsafe/);
});

test("restore failure cleanup removes only the uploaded object paths", async () => {
  let receivedBucket = "";
  let receivedPaths = [];
  const storage = { from(bucket) { receivedBucket = bucket; return { async remove(paths) { receivedPaths = paths; return { error: null }; } }; } };
  assert.equal(await cleanupUploadedRestorePaths(storage, "globora-office-drive", ["user-123/restore-a.docx", "user-123/restore-b.pdf"]), null);
  assert.equal(receivedBucket, "globora-office-drive");
  assert.deepEqual(receivedPaths, ["user-123/restore-a.docx", "user-123/restore-b.pdf"]);
});

test("restore failure cleanup reports Storage errors and thrown failures", async () => {
  const storageError = { from() { return { async remove() { return { error: { message: "injected storage failure" } }; } }; } };
  const thrownError = { from() { return { async remove() { throw new Error("injected network failure"); } }; } };
  assert.equal(await cleanupUploadedRestorePaths(storageError, "globora-office-drive", ["user-123/a"]), "injected storage failure");
  assert.equal(await cleanupUploadedRestorePaths(thrownError, "globora-office-drive", ["user-123/a"]), "injected network failure");
  assert.equal(await cleanupUploadedRestorePaths(storageError, "globora-office-drive", []), null);
});

test("accepts paginated snapshots with more than 200 small Drive files", () => {
  const binaryFiles = Array.from({ length: 201 }, (_, index) => ({
    name: "1000-" + index + ".txt",
    originalName: index + ".txt",
    contentType: "text/plain",
    base64: "QQ==",
    size: 1
  }));
  assert.equal(validateBackupSnapshot({ ...valid, binaryFiles }, "user-123"), null);
});
