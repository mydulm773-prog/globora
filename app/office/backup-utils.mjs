const ALLOWED_MODULES = new Set([
  "Sheets", "Writer", "Slides", "Database", "Accounting", "Forms",
  "Calendar", "PDF Studio", "File Manager", "Mail"
]);

export function getStoredFileName(name) {
  return String(name ?? "").replace(/^\\d+-[0-9a-f-]+-/i, "");
}

export function isSafeBackupPath(path, userId) {
  if (typeof path !== "string" || typeof userId !== "string" || !userId) return false;
  if (!path.startsWith(userId + "/")) return false;
  const filename = path.slice(userId.length + 1);
  return Boolean(filename) &&
    !filename.includes("/") &&
    !filename.includes("\\\\") &&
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
  return null;
}
