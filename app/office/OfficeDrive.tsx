"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { getStoredFileName, isSafeBackupPath, validateBackupSnapshot } from "./backup-utils.mjs";

type DriveFile = { name: string; id?: string | null; metadata?: { size?: number; mimetype?: string } | null; created_at?: string | null };
type BackupRecord = { id: string; storage_path: string; file_size_bytes: number; created_at: string; checksum_sha256: string };
type AutoBackupRecord = { id: string; created_at: string; checksum_sha256: string };
type OfficeFile = { module: string; name: string; content: Record<string, unknown>; created_at?: string; updated_at?: string };
type BackupBinaryFile = { name: string; originalName: string; contentType: string; base64: string; size: number };
type BackupSnapshot = { app: string; schemaVersion: number; userId: string; createdAt: string; files: OfficeFile[]; binaryFiles: BackupBinaryFile[] };

const DRIVE_BUCKET = "globora-office-drive";
const BACKUP_BUCKET = "globora-backups";
const MAX_DRIVE_FILE_BYTES = 50 * 1024 * 1024;
const MAX_BACKUP_BYTES = 100 * 1024 * 1024;
const DRIVE_LIST_PAGE_SIZE = 100;

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function sha256(blob: Blob) {
  if (!globalThis.crypto?.subtle) throw new Error("Secure checksum is unavailable in this browser. Open GLOBORA over HTTPS.");
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function OfficeDrive() {
  const [userId, setUserId] = useState<string | null>(null);
  const activeUserRef = useRef<string | null>(null);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [autoBackups, setAutoBackups] = useState<AutoBackupRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Checking account…");

  const refresh = useCallback(async (uid: string) => {
    const [driveResult, backupResult, autoResult] = await Promise.all([
      supabase.storage.from(DRIVE_BUCKET).list(uid, { limit: 200, sortBy: { column: "created_at", order: "desc" } }),
      supabase.from("user_backup_records").select("id,storage_path,file_size_bytes,created_at,checksum_sha256").eq("user_id", uid).order("created_at", { ascending: false }).limit(30),
      supabase.from("globora_office_auto_backups").select("id,created_at,checksum_sha256").eq("user_id", uid).order("created_at", { ascending: false }).limit(30)
    ]);
    if (activeUserRef.current !== uid) return;
    if (driveResult.error) setMessage("Cloud file list failed: " + driveResult.error.message);
    else setFiles((driveResult.data ?? []).filter(item => item.id !== null && item.name && !item.name.startsWith(".")) as DriveFile[]);
    if (backupResult.error) {
      setBackups([]);
      setMessage("Backup history failed: " + backupResult.error.message);
    } else setBackups((backupResult.data ?? []) as BackupRecord[]);
    if (autoResult.error) setAutoBackups([]);
    else setAutoBackups((autoResult.data ?? []) as AutoBackupRecord[]);
    if (!driveResult.error && !backupResult.error) {
      setMessage("GLOBORA Cloud · " + (driveResult.data ?? []).filter(item => item.id !== null).length + " files · " + (backupResult.data ?? []).length + " backups");
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id ?? null;
      activeUserRef.current = uid;
      activeUserRef.current = uid;
      setUserId(uid);
      if (uid) void refresh(uid);
      else {
        setFiles([]);
        setBackups([]);
        setAutoBackups([]);
        setMessage("Sign in to use private Cloud Drive and Backup.");
      }
    });
    void supabase.auth.getUser().then(({ data, error }) => {
      if (!alive) return;
      const uid = data.user?.id ?? null;
      activeUserRef.current = uid;
      setUserId(uid);
      if (uid) void refresh(uid);
      else setMessage(error ? "Account check failed: " + error.message : "Sign in to use private Cloud Drive and Backup.");
    }).catch(() => { if (alive) setMessage("Could not check account."); });
    return () => {
      alive = false;
      authListener.subscription.unsubscribe();
    };
  }, [refresh]);

  const upload = async (selected: FileList | null) => {
    if (!userId || !selected?.length) return;
    setBusy(true);
    setMessage("Uploading files…");
    try {
      for (const file of Array.from(selected)) {
        if (file.size > MAX_DRIVE_FILE_BYTES) throw new Error(file.name + " exceeds the 50 MB file limit.");
        const safeName = file.name.replace(/[\\/]/g, "_").trim();
        if (!safeName || safeName === "." || safeName === "..") throw new Error("Invalid file name.");
        const path = userId + "/" + Date.now() + "-" + crypto.randomUUID() + "-" + safeName;
        const { error } = await supabase.storage.from(DRIVE_BUCKET).upload(path, file, {
          upsert: false, contentType: file.type || "application/octet-stream"
        });
        if (error) throw error;
      }
      await refresh(userId);
      setMessage("Upload complete · files stored privately in GLOBORA Cloud.");
    } catch (error) {
      await refresh(userId);
      setMessage(errorMessage(error, "Upload failed."));
    } finally { setBusy(false); }
  };

  const download = async (file: DriveFile) => {
    if (!userId || !file.name) return;
    setBusy(true);
    setMessage("Preparing download…");
    try {
      const { data, error } = await supabase.storage.from(DRIVE_BUCKET).download(userId + "/" + file.name);
      if (error || !data) throw error ?? new Error("File not found.");
      downloadBlob(data, getStoredFileName(file.name));
      setMessage("Download started.");
    } catch (error) { setMessage(errorMessage(error, "Download failed.")); }
    finally { setBusy(false); }
  };

  const createBackupForUser = async (uid: string) => {
    const { data: rows, error: readError } = await supabase.from("globora_office_files")
      .select("module,name,content,created_at,updated_at").eq("user_id", uid);
    if (readError) throw readError;
    const driveItems: DriveFile[] = [];
    for (let offset = 0; ; offset += DRIVE_LIST_PAGE_SIZE) {
      const { data: page, error: driveListError } = await supabase.storage.from(DRIVE_BUCKET).list(uid, { limit: DRIVE_LIST_PAGE_SIZE, offset, sortBy: { column: "name", order: "asc" } });
      if (driveListError) throw driveListError;
      const visiblePage = (page ?? []).filter(entry => entry.id !== null && entry.name && !entry.name.startsWith(".")) as DriveFile[];
      driveItems.push(...visiblePage);
      if (!page || page.length < DRIVE_LIST_PAGE_SIZE) break;
    }
    const binaryFiles: BackupBinaryFile[] = [];
    let totalDriveBytes = 0;
    for (const item of driveItems) {
      const { data: fileBlob, error: fileError } = await supabase.storage.from(DRIVE_BUCKET).download(uid + "/" + item.name);
      if (fileError || !fileBlob) throw fileError ?? new Error("Could not read Drive file " + item.name);
      totalDriveBytes += fileBlob.size;
      if (fileBlob.size > MAX_DRIVE_FILE_BYTES) throw new Error("A Cloud Drive file exceeds the 50 MB per-file limit: " + getStoredFileName(item.name));
      if (totalDriveBytes > 70 * 1024 * 1024) throw new Error("Cloud Drive files exceed the 70 MB total binary backup limit. Remove or download some files before backing up.");
      const bytes = new Uint8Array(await fileBlob.arrayBuffer());
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      binaryFiles.push({ name: item.name, originalName: getStoredFileName(item.name), contentType: fileBlob.type || "application/octet-stream", base64: btoa(binary), size: fileBlob.size });
    }
    const snapshot: BackupSnapshot = {
      app: "GLOBORA Office",
      schemaVersion: 1,
      userId: uid,
      createdAt: new Date().toISOString(),
      files: (rows ?? []) as OfficeFile[],
      binaryFiles
    };
    const validationError = validateBackupSnapshot(snapshot, uid);
    if (validationError) throw new Error(validationError);
    const blob = new Blob([JSON.stringify(snapshot)], { type: "application/json" });
    if (blob.size > MAX_BACKUP_BYTES) throw new Error("Backup exceeds the 100 MB cloud backup limit.");
    const checksum = await sha256(blob);
    const path = uid + "/" + Date.now() + "-" + crypto.randomUUID() + ".globora-backup.json";
    const { error: uploadError } = await supabase.storage.from(BACKUP_BUCKET).upload(path, blob, {
      upsert: false, contentType: "application/json"
    });
    if (uploadError) throw uploadError;

    try {
      const { data: verifiedBlob, error: verifyError } = await supabase.storage.from(BACKUP_BUCKET).download(path);
      if (verifyError || !verifiedBlob) throw verifyError ?? new Error("Uploaded backup could not be read back.");
      if (verifiedBlob.size !== blob.size || await sha256(verifiedBlob) !== checksum) {
        throw new Error("Cloud backup verification failed.");
      }
      const { error: recordError } = await supabase.from("user_backup_records").insert({
        user_id: uid, storage_path: path, backup_type: "office", checksum_sha256: checksum, file_size_bytes: blob.size
      });
      if (recordError) throw recordError;
    } catch (error) {
      await supabase.storage.from(BACKUP_BUCKET).remove([path]);
      throw error;
    }
    return snapshot.files.length;
  };

  const restoreAutomaticBackup = async (backup: AutoBackupRecord) => {
    if (!userId || busy) return;
    if (!window.confirm("Restore this automatic structured-data snapshot? Current Office records will be replaced atomically. Binary Cloud Drive files are not included.")) return;
    setBusy(true);
    setMessage("Creating a safety backup and restoring the selected snapshot…");
    try {
      await createBackupForUser(userId);
      const { error } = await supabase.rpc("globora_office_restore_auto_backup", { p_backup_id: backup.id });
      if (error) throw error;
      await refresh(userId);
      setMessage("Automatic structured-data snapshot restored. A manual safety backup was created first.");
    } catch (error) {
      await refresh(userId);
      setMessage("Automatic restore failed: " + errorMessage(error, "Unknown error."));
    } finally { setBusy(false); }
  };

  const createBackup = async () => {
    if (!userId || busy) return;
    setBusy(true);
    setMessage("Creating and verifying a secure cloud backup…");
    try {
      const count = await createBackupForUser(userId);
      await refresh(userId);
      setMessage("Backup created and verified · " + count + " Office modules saved.");
    } catch (error) {
      setMessage(errorMessage(error, "Backup failed."));
    } finally { setBusy(false); }
  };

  const restoreBackup = async (backup: BackupRecord) => {
    if (!userId || busy) return;
    if (!isSafeBackupPath(backup.storage_path, userId)) {
      setMessage("This backup path does not belong to the signed-in account.");
      return;
    }
    if (!backup.checksum_sha256 || !/^[a-f0-9]{64}$/i.test(backup.checksum_sha256)) {
      setMessage("This backup has no valid integrity checksum and cannot be restored safely.");
      return;
    }
    if (!window.confirm("Restore this backup? A safety backup of your current Office data will be created first. Matching modules will then be replaced; modules not present in the backup will remain unchanged.")) return;
    setBusy(true);
    setMessage("Creating a safety backup before restore…");
    const uploadedRestorePaths: string[] = [];
    let recordsCommitted = false;
    try {
      const restoreUserId = userId;
      const safetyCount = await createBackupForUser(restoreUserId);
      if (activeUserRef.current !== restoreUserId) throw new Error("The signed-in account changed during restore. No restore data was committed.");
      setMessage("Safety backup saved (" + safetyCount + " modules). Downloading selected backup…");
      const { data: blob, error: downloadError } = await supabase.storage.from(BACKUP_BUCKET).download(backup.storage_path);
      if (downloadError || !blob) throw downloadError ?? new Error("Backup file not found.");
      if (blob.size > MAX_BACKUP_BYTES || blob.size !== Number(backup.file_size_bytes)) throw new Error("Backup size does not match its saved record or the 100 MB safety limit.");
      if (await sha256(blob) !== backup.checksum_sha256.toLowerCase()) throw new Error("Backup integrity check failed. No data was restored.");
      const parsed: unknown = JSON.parse(await blob.text());
      const validationError = validateBackupSnapshot(parsed, restoreUserId);
      if (validationError) throw new Error(validationError);
      const snapshot = parsed as BackupSnapshot;
      for (const file of snapshot.binaryFiles ?? []) {
        if (activeUserRef.current !== restoreUserId) throw new Error("The signed-in account changed during restore.");
        const binary = atob(file.base64);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
        const safeName = file.originalName.replace(/[\\/]/g, "_").trim() || "restored-file";
        const path = restoreUserId + "/" + Date.now() + "-" + crypto.randomUUID() + "-" + safeName;
        const { error: fileRestoreError } = await supabase.storage.from(DRIVE_BUCKET).upload(path, new Blob([bytes], { type: file.contentType }), { upsert: false, contentType: file.contentType });
        if (fileRestoreError) throw fileRestoreError;
        uploadedRestorePaths.push(path);
      }
      if (activeUserRef.current !== restoreUserId) throw new Error("The signed-in account changed before Office records could be restored.");
      if (snapshot.files.length) {
        const restored = snapshot.files.map(file => ({
          user_id: restoreUserId,
          module: file.module,
          name: file.name,
          content: file.content,
          created_at: file.created_at ?? new Date().toISOString(),
          updated_at: new Date().toISOString()
        }));
        const { error: restoreError } = await supabase.from("globora_office_files")
          .upsert(restored, { onConflict: "user_id,module" });
        if (restoreError) throw restoreError;
      }
      recordsCommitted = true;
      await refresh(restoreUserId);
      setMessage("Restore completed · " + snapshot.files.length + " modules restored. Your pre-restore safety backup is in history.");
    } catch (error) {
      let rollbackMessage = "";
      if (!recordsCommitted && uploadedRestorePaths.length) {
        const { error: rollbackError } = await supabase.storage.from(DRIVE_BUCKET).remove(uploadedRestorePaths);
        if (rollbackError) rollbackMessage = " Cleanup of partially restored Drive files also failed: " + errorMessage(rollbackError, "Unknown cleanup error.");
      }
      if (activeUserRef.current === userId) await refresh(userId);
      setMessage("Restore stopped: " + errorMessage(error, "Unknown error.") + ". The pre-restore safety backup remains available." + rollbackMessage);
    } finally { setBusy(false); }
  };

  const downloadBackup = async (backup: BackupRecord) => {
    if (!userId || !isSafeBackupPath(backup.storage_path, userId)) return;
    setBusy(true);
    setMessage("Downloading backup…");
    try {
      const { data, error } = await supabase.storage.from(BACKUP_BUCKET).download(backup.storage_path);
      if (error || !data) throw error ?? new Error("Backup file not found.");
      if (data.size !== Number(backup.file_size_bytes) || !backup.checksum_sha256 || await sha256(data) !== backup.checksum_sha256.toLowerCase()) {
        throw new Error("Backup integrity check failed. Download cancelled.");
      }
      if (data.size > MAX_BACKUP_BYTES) throw new Error("Backup exceeds the 100 MB download safety limit.");
      downloadBlob(data, "GLOBORA-Office-Backup-" + new Date(backup.created_at).toISOString().slice(0, 10) + ".json");
      setMessage("Verified backup download started.");
    } catch (error) { setMessage(errorMessage(error, "Backup download failed.")); }
    finally { setBusy(false); }
  };

  const deleteBackup = async (backup: BackupRecord) => {
    if (!userId || busy || !isSafeBackupPath(backup.storage_path, userId)) return;
    if (!window.confirm("Permanently delete this backup? This cannot be undone.")) return;
    setBusy(true);
    setMessage("Deleting backup…");
    try {
      const { error: storageError } = await supabase.storage.from(BACKUP_BUCKET).remove([backup.storage_path]);
      if (storageError) throw storageError;
      const { error: recordError } = await supabase.from("user_backup_records").delete().eq("id", backup.id).eq("user_id", userId);
      if (recordError) throw recordError;
      await refresh(userId);
      setMessage("Backup deleted.");
    } catch (error) { setMessage(errorMessage(error, "Backup deletion failed.")); }
    finally { setBusy(false); }
  };

  const remove = async (file: DriveFile) => {
    if (!userId || busy || !file.name) return;
    if (!window.confirm("Delete " + getStoredFileName(file.name) + " from GLOBORA Cloud?")) return;
    setBusy(true);
    try {
      const { error } = await supabase.storage.from(DRIVE_BUCKET).remove([userId + "/" + file.name]);
      if (error) throw error;
      await refresh(userId);
      setMessage("File deleted.");
    } catch (error) { setMessage(errorMessage(error, "File deletion failed.")); }
    finally { setBusy(false); }
  };

  return <section className="office-drive">
    <div className="drive-head"><div><h3>GLOBORA Cloud Drive</h3><p>Private file storage · Maximum 50 MB per file</p></div>
      <label className="office-xlsx-button">{busy ? "Working…" : "Upload files"}<input type="file" multiple hidden disabled={!userId || busy} onChange={e => { void upload(e.target.files); e.currentTarget.value = ""; }}/></label>
    </div>
    <p role="status" aria-live="polite" className="drive-status">{message}</p>
    {!userId ? <p>Sign in to use private Cloud Drive and Backup.</p> : files.length ? <div className="database-table-wrap"><table><thead><tr><th>File</th><th>Size</th><th>Action</th></tr></thead><tbody>
      {files.map(file => <tr key={file.name}><td>{getStoredFileName(file.name)}</td><td>{((file.metadata?.size ?? 0) / 1024).toFixed(1)} KB</td><td><button disabled={busy} onClick={() => void download(file)}>Download</button> <button disabled={busy} onClick={() => void remove(file)}>Delete</button></td></tr>)}
    </tbody></table></div> : <p>Your Cloud Drive is empty. Upload a document to begin.</p>}
    <div className="backup-panel">
      <div className="drive-head"><div><h3>Cloud Backup & Restore</h3><p>Office workspace + Cloud Drive binary files (100 MB archive limit · up to 70 MB Drive data)</p></div>
        <button className="office-xlsx-button" disabled={!userId || busy} onClick={() => void createBackup()}>{busy ? "Working…" : "Back up now"}</button>
      </div>
      <p className="drive-status">Private to your signed-in account · Maximum backup archive 100 MB · Drive binary data up to 70 MB · Last 30 backups shown. Restore creates a safety backup first.</p>
      {!backups.length ? <p>No cloud backups yet.</p> : <div className="database-table-wrap"><table><thead><tr><th>Created</th><th>Size</th><th>Actions</th></tr></thead><tbody>
        {backups.map(backup => <tr key={backup.id}><td>{new Date(backup.created_at).toLocaleString()}</td><td>{(Number(backup.file_size_bytes) / 1024).toFixed(1)} KB</td><td><button disabled={busy} onClick={() => void restoreBackup(backup)}>Restore</button> <button disabled={busy} onClick={() => void downloadBackup(backup)}>Download</button> <button disabled={busy} onClick={() => void deleteBackup(backup)}>Delete</button></td></tr>)}
      </tbody></table></div>}
    </div>
    <div className="backup-panel">
      <div className="drive-head"><div><h3>Automatic Daily Snapshots</h3><p>Structured Office records · 30-day retention · excludes binary Drive files</p></div></div>
      {!autoBackups.length ? <p>No automatic snapshot has run yet. Scheduled daily at 02:00 Bangladesh time.</p> : <div className="database-table-wrap"><table><thead><tr><th>Created</th><th>SHA-256</th><th>Action</th></tr></thead><tbody>
        {autoBackups.map(backup => <tr key={backup.id}><td>{new Date(backup.created_at).toLocaleString()}</td><td>{backup.checksum_sha256.slice(0,16)}…</td><td><button disabled={busy} onClick={() => void restoreAutomaticBackup(backup)}>Restore snapshot</button></td></tr>)}
      </tbody></table></div>}
    </div>
  </section>;
}
