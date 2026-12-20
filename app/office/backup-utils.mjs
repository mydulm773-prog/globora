const ALLOWED_MODULES = new Set([
  "Sheets", "Writer", "Slides", "Database", "Accounting", "Forms",
  "Calendar", "PDF Studio", "File Manager", "Mail"
]);

export function getStoredFileName(name) {
  return String(name ?? "").replace(/^\d+-[0-9a-f-]+-/i, "");
}

export function isSafeBackupPath(path, userId) {
  if (typeof path !== "string" || typeof userId !== "string" || !userId) return false;
  if (!path.startsWith(userId + "/")) return false;
  const filename = path.slice(userId.length + 1);
  return Boolean(filename) &&
    !filename.includes("/") &&
    !filename.includes("\\") &&
    !filename.includes("..") &&
    filename.endsWith(".globora-backup.json");
}

export function validateBackupSnapshot(snapshot, expectedUserId) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) return "Backup file is not a valid object.";
  if (snapshot.app !== "GLOBORA Office" || snapshot.schemaVersion !== 1) return "Unsupported backup format or version.";
  if (snapshot.userId !== expectedUserId) return "This backup belongs to a different account.";
  if (typeof snapshot.createdAt !== "string" || !Number.isFinite(Date.parse(snapshot.createdAt))) return "Backup creation date is invalid.";
  if (!Array.isArray(snapshot.files)) return "Backup file list is invalid.";

  const seen = new Set();
  for (const file of snapshot.files) {
    if (!file || typeof file !== "object" || Array.isArray(file)) return "A backup entry is invalid.";
    if (typeof file.module !== "string" || !ALLOWED_MODULES.has(file.module)) return "Backup contains an unsupported Office module.";
    if (seen.has(file.module)) return "Backup contains duplicate module entries.";
    seen.add(file.module);
    if (typeof file.name !== "string" || !file.name.trim() || file.name.length > 160) return "A backup file name is invalid.";
    if (!file.content || typeof file.content !== "object" || Array.isArray(file.content)) return "A backup module has invalid content.";
    if (file.created_at !== undefined && (typeof file.created_at !== "string" || !Number.isFinite(Date.parse(file.created_at)))) return "A backup entry has an invalid creation date.";
    if (file.updated_at !== undefined && (typeof file.updated_at !== "string" || !Number.isFinite(Date.parse(file.updated_at)))) return "A backup entry has an invalid update date.";
  }
  if (snapshot.binaryFiles !== undefined) {
    if (!Array.isArray(snapshot.binaryFiles)) return "Backup binary file list is invalid.";
    if (snapshot.binaryFiles.length > 1000) return "Backup contains too many binary files.";
    let totalBytes = 0;
    const paths = new Set();
    for (const file of snapshot.binaryFiles) {
      if (!file || typeof file !== "object" || typeof file.name !== "string" || typeof file.originalName !== "string" ||
          typeof file.contentType !== "string" || typeof file.base64 !== "string" || !Number.isInteger(file.size) || file.size < 0) {
        return "A binary backup entry is invalid.";
      }
      if (file.name.includes("/") || file.name.includes("\\") || file.name.includes("..") || paths.has(file.name)) return "A binary backup path is unsafe or duplicated.";
      if (file.size > 50 * 1024 * 1024 || file.base64.length > 67_108_864 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(file.base64)) return "A binary backup payload is invalid or exceeds the 50 MB per-file limit.";
      const decodedSize = Math.floor(file.base64.length * 3 / 4) - (file.base64.endsWith("==") ? 2 : file.base64.endsWith("=") ? 1 : 0);
      if (decodedSize !== file.size) return "A binary backup file size is inconsistent.";
      totalBytes += file.size;
      if (totalBytes > 70 * 1024 * 1024) return "Binary files exceed the 70 MB safe backup payload limit.";
      paths.add(file.name);
    }
  }
  return null;
}

/**
 * Remove binary objects uploaded by an interrupted restore.
 * Returns null on success, otherwise a safe error message for the UI.
 */
export async function cleanupUploadedRestorePaths(storage, bucket, paths) {
  if (!Array.isArray(paths) || paths.length === 0) return null;
  try {
    const { error } = await storage.from(bucket).remove(paths);
    return error ? (error.message || "Storage cleanup failed.") : null;
  } catch (error) {
    return error instanceof Error ? error.message : "Storage cleanup failed.";
  }
}
