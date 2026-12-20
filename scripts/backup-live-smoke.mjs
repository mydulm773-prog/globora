import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { cleanupUploadedRestorePaths } from "../app/office/backup-utils.mjs";

const required = [
  "GLOBORA_E2E_SUPABASE_URL",
  "GLOBORA_E2E_SUPABASE_ANON_KEY",
  "GLOBORA_E2E_ACCESS_TOKEN",
  "GLOBORA_E2E_USER_ID",
  "GLOBORA_E2E_DEDICATED_USER"
];
for (const name of required) {
  if (!process.env[name]) throw new Error("Missing required environment variable: " + name);
}
if (process.env.GLOBORA_E2E_DEDICATED_USER !== "1") {
  throw new Error("Refusing to run: use a dedicated, disposable Supabase test account and set GLOBORA_E2E_DEDICATED_USER=1.");
}

const url = process.env.GLOBORA_E2E_SUPABASE_URL;
const anonKey = process.env.GLOBORA_E2E_SUPABASE_ANON_KEY;
const accessToken = process.env.GLOBORA_E2E_ACCESS_TOKEN;
const userId = process.env.GLOBORA_E2E_USER_ID;
const driveBucket = "globora-office-drive";
const backupBucket = "globora-backups";
const tag = "__globora-live-smoke-" + Date.now() + "-" + randomUUID();
const drivePath = userId + "/" + tag + ".txt";
const backupPath = userId + "/" + tag + ".globora-backup.json";
const restoredDrivePath = userId + "/" + tag + "-restored.txt";
const payload = Buffer.from("GLOBORA live backup round-trip " + tag, "utf8");
const digest = value => createHash("sha256").update(value).digest("hex");
const client = createClient(url, anonKey, {
  global: { headers: { Authorization: "Bearer " + accessToken } },
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});

let restoreWasApplied = false;
let primaryDriveUploadSucceeded = false;
let backupUploadSucceeded = false;
let restoredDriveUploadSucceeded = false;

try {
  const { data: authData, error: authError } = await client.auth.getUser(accessToken);
  if (authError) throw authError;
  assert.equal(authData.user?.id, userId, "Access token must belong to the configured dedicated test user.");

  const { data: existingRows, error: rowsError } = await client
    .from("globora_office_files")
    .select("module")
    .eq("user_id", userId);
  if (rowsError) throw rowsError;
  assert.equal(existingRows?.length ?? 0, 0, "Dedicated test account must have no existing Office records.");

  const { error: driveUploadError } = await client.storage.from(driveBucket).upload(
    drivePath,
    new Blob([payload], { type: "text/plain" }),
    { contentType: "text/plain", upsert: false }
  );
  if (driveUploadError) throw driveUploadError;
  primaryDriveUploadSucceeded = true;

  const { data: driveDownload, error: driveDownloadError } = await client.storage.from(driveBucket).download(drivePath);
  if (driveDownloadError || !driveDownload) throw driveDownloadError ?? new Error("Drive download returned no file.");
  const downloadedPayload = Buffer.from(await driveDownload.arrayBuffer());
  assert.equal(digest(downloadedPayload), digest(payload), "Cloud Drive download must match uploaded bytes.");

  const createdAt = new Date().toISOString();
  const snapshot = {
    app: "GLOBORA Office",
    schemaVersion: 1,
    userId,
    createdAt,
    files: [
      "Sheets", "Writer", "Slides", "Database", "Accounting",
      "Forms", "Calendar", "PDF Studio", "File Manager", "Mail"
    ].map(module => ({
      module,
      name: tag + "-" + module,
      content: { text: "Live restore verification " + module + " " + tag },
      created_at: createdAt
    })),
    binaryFiles: [{
      name: tag + ".txt",
      originalName: "live-smoke.txt",
      contentType: "text/plain",
      base64: payload.toString("base64"),
      size: payload.length
    }]
  };
  const backupBytes = Buffer.from(JSON.stringify(snapshot), "utf8");
  const backupChecksum = digest(backupBytes);

  const { error: backupUploadError } = await client.storage.from(backupBucket).upload(
    backupPath,
    new Blob([backupBytes], { type: "application/json" }),
    { contentType: "application/json", upsert: false }
  );
  if (backupUploadError) throw backupUploadError;
  backupUploadSucceeded = true;

  const { data: firstBackupDownload, error: firstBackupDownloadError } = await client.storage.from(backupBucket).download(backupPath);
  if (firstBackupDownloadError || !firstBackupDownload) throw firstBackupDownloadError ?? new Error("Backup download returned no file.");
  const firstBackupBytes = Buffer.from(await firstBackupDownload.arrayBuffer());
  assert.equal(digest(firstBackupBytes), backupChecksum, "First backup download checksum mismatch.");
  const downloadedSnapshot = JSON.parse(firstBackupBytes.toString("utf8"));
  assert.equal(downloadedSnapshot.userId, userId);
  assert.equal(downloadedSnapshot.binaryFiles[0].size, payload.length);

  const binaryEntry = downloadedSnapshot.binaryFiles[0];
  const restoredBinary = Buffer.from(binaryEntry.base64, "base64");
  assert.equal(digest(restoredBinary), digest(payload), "Binary payload decoded from downloaded backup must match the source.");
  const { error: restoredDriveUploadError } = await client.storage.from(driveBucket).upload(
    restoredDrivePath,
    new Blob([restoredBinary], { type: binaryEntry.contentType }),
    { contentType: binaryEntry.contentType, upsert: false }
  );
  if (restoredDriveUploadError) throw restoredDriveUploadError;
  restoredDriveUploadSucceeded = true;
  const { data: restoredBinaryDownload, error: restoredBinaryDownloadError } = await client.storage.from(driveBucket).download(restoredDrivePath);
  if (restoredBinaryDownloadError || !restoredBinaryDownload) throw restoredBinaryDownloadError ?? new Error("Restored Drive file could not be downloaded again.");
  assert.equal(digest(Buffer.from(await restoredBinaryDownload.arrayBuffer())), digest(payload), "Restored binary file re-download checksum mismatch.");

  const { data: restoredCount, error: restoreError } = await client.rpc("globora_office_restore_manual_snapshot", {
    p_files: downloadedSnapshot.files
  });
  if (restoreError) throw restoreError;
  restoreWasApplied = true;
  assert.equal(Number(restoredCount), 10, "Restore RPC should insert all ten supported Office modules.");

  const { data: restoredRow, error: restoredRowError } = await client
    .from("globora_office_files")
    .select("module,name,content")
    .eq("user_id", userId)
    .eq("module", "Writer")
    .maybeSingle();
  if (restoredRowError) throw restoredRowError;
  assert.equal(restoredRow?.name, tag + "-Writer", "Restored Writer row was not found.");
  assert.equal(restoredRow?.content?.text, "Live restore verification Writer " + tag);
  const { data: allRestoredRows, error: allRestoredRowsError } = await client
    .from("globora_office_files")
    .select("module")
    .eq("user_id", userId);
  if (allRestoredRowsError) throw allRestoredRowsError;
  assert.equal(allRestoredRows?.length ?? 0, 10, "All ten module rows must be restored.");
  assert.deepEqual(
    new Set(allRestoredRows.map(row => row.module)),
    new Set(["Sheets", "Writer", "Slides", "Database", "Accounting", "Forms", "Calendar", "PDF Studio", "File Manager", "Mail"])
  );

  const { data: secondBackupDownload, error: secondBackupDownloadError } = await client.storage.from(backupBucket).download(backupPath);
  if (secondBackupDownloadError || !secondBackupDownload) throw secondBackupDownloadError ?? new Error("Post-restore backup re-download returned no file.");
  const secondBackupBytes = Buffer.from(await secondBackupDownload.arrayBuffer());
  assert.equal(digest(secondBackupBytes), backupChecksum, "Post-restore re-download checksum mismatch.");

  const missingBucket = "globora-intentionally-missing-" + randomUUID();
  const { error: injectedUploadError } = await client.storage.from(missingBucket).upload(
    userId + "/" + tag + "-fail.txt",
    new Blob([payload], { type: "text/plain" }),
    { contentType: "text/plain", upsert: false }
  );
  assert.ok(injectedUploadError, "Upload to a non-existent bucket should fail at the real Storage API.");

  const cleanupError = await cleanupUploadedRestorePaths(client.storage, driveBucket, [drivePath]);
  if (cleanupError) throw new Error("Real Storage cleanup failed after injected upload failure: " + cleanupError);
  primaryDriveUploadSucceeded = false;

  const { data: afterCleanup, error: afterCleanupError } = await client.storage.from(driveBucket).download(drivePath);
  assert.ok(afterCleanupError, "The uploaded Drive object should be absent after cleanup.");
  assert.equal(afterCleanup, null);

  console.log("LIVE BACKUP SMOKE PASSED");
  console.log("- Real Cloud Drive upload/download SHA-256 matched");
  console.log("- Real private backup Storage upload/download SHA-256 matched");
  console.log("- Real authenticated Restore RPC inserted and read back the test Writer record");
  console.log("- Backup re-download after restore matched the original SHA-256");
  console.log("- Real Storage upload failure was injected; uploaded Drive object was removed and absence verified");
} finally {
  if (restoreWasApplied) {
    const { error } = await client.rpc("globora_office_restore_manual_snapshot", { p_files: [] });
    if (error) console.error("CLEANUP WARNING: Could not clear the disposable test user's Office row:", error.message);
  }
  if (restoredDriveUploadSucceeded) {
    const cleanupError = await cleanupUploadedRestorePaths(client.storage, driveBucket, [restoredDrivePath]);
    if (cleanupError) console.error("CLEANUP WARNING: Could not remove the restored test Drive object:", cleanupError);
  }
  if (restoredDriveUploadSucceeded) {
    const cleanupError = await cleanupUploadedRestorePaths(client.storage, driveBucket, [restoredDrivePath]);
    if (cleanupError) console.error("CLEANUP WARNING: Could not remove the restored test Drive object:", cleanupError);
  }
  if (primaryDriveUploadSucceeded) {
    const cleanupError = await cleanupUploadedRestorePaths(client.storage, driveBucket, [drivePath]);
    if (cleanupError) console.error("CLEANUP WARNING: Could not remove the test Drive object:", cleanupError);
  }
  if (backupUploadSucceeded) {
    const { error } = await client.storage.from(backupBucket).remove([backupPath]);
    if (error) console.error("CLEANUP WARNING: Could not remove the test backup object:", error.message);
  }
}
