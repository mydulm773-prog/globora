export type BackupFile = {
  module: string;
  name: string;
  content: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
};
export type BackupSnapshot = {
  app: string;
  schemaVersion: number;
  userId: string;
  createdAt: string;
  files: BackupFile[];
};
export function getStoredFileName(name: string): string;
export function isSafeBackupPath(path: string, userId: string): boolean;
export function validateBackupSnapshot(snapshot: unknown, expectedUserId: string): string | null;
