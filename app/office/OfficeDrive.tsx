"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type DriveFile = { name: string; id?: string | null; metadata?: { size?: number; mimetype?: string } | null; created_at?: string | null; };
type BackupRecord = { id: string; storage_path: string; file_size_bytes: number; created_at: string; checksum_sha256?: string | null };
type OfficeFile = { module: string; name: string; content: Record<string, unknown>; created_at?: string; updated_at?: string };

const BACKUP_BUCKET = "globora-backups";
const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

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
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
}

export default function OfficeDrive() {
  const [userId, setUserId] = useState<string | null>(null);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Checking account…");

  const refresh = useCallback(async (uid: string) => {
    const [{ data, error }, backupResult] = await Promise.all([
      supabase.storage.from("globora-office-drive").list(uid, { limit: 200, sortBy: { column: "created_at", order: "desc" } }),
      supabase.from("user_backup_records").select("id,storage_path,file_size_bytes,created_at,checksum_sha256").eq("user_id", uid).order("created_at", { ascending: false }).limit(30)
    ]);
    if (error) { setMessage("Cloud list failed: " + error.message); return; }
    setFiles((data ?? []).filter(item => item.name && !item.name.startsWith(".")).map(item => ({ ...item, name: item.name })));
    if (backupResult.error) setMessage("Backup history failed: " + backupResult.error.message);
    else setBackups((backupResult.data ?? []) as BackupRecord[]);
    setMessage("GLOBORA Cloud · " + (data?.length ?? 0) + " files · " + (backupResult.data?.length ?? 0) + " backups");
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data, error }) => {
      if (!alive) return;
      const uid = data.user?.id ?? null;
      setUserId(uid);
      if (uid) void refresh(uid);
      else setMessage(error ? "Account check failed: " + error.message : "Sign in to use private Cloud Drive and Backup.");
    }).catch(() => { if (alive) setMessage("Could not check account."); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id ?? null;
      setUserId(uid);
      if (uid) void refresh(uid);
      else { setFiles([]); setBackups([]); setMessage("Sign in to use private Cloud Drive and Backup."); }
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [refresh]);

  const upload = async (selected: FileList | null) => {
    if (!userId || !selected?.length) return;
    setBusy(true); setMessage("Uploading…");
    try {
      for (const file of Array.from(selected)) {
        if (file.size > 50 * 1024 * 1024) throw new Error(file.name + " exceeds the 50 MB limit.");
        const safeName = file.name.replace(/[\\/]/g, "_");
        const path = userId + "/" + Date.now() + "-" + crypto.randomUUID() + "-" + safeName;
        const { error } = await supabase.storage.from("globora-office-drive").upload(path, file, {
          upsert: false, contentType: file.type || "application/octet-stream"
        });
        if (error) throw error;
      }
      await refresh(userId);
      setMessage("Upload complete · files stored privately in GLOBORA Cloud.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Upload failed."); }
    finally { setBusy(false); }
  };

  const download = async (file: DriveFile) => {
    if (!userId) return;
    setBusy(true); setMessage("Preparing download…");
    try {
      const { data, error } = await supabase.storage.from("globora-office-drive").download(userId + "/" + file.name);
      if (error || !data) throw error ?? new Error("File not found.");
      downloadBlob(data, file.name.replace(/^\\d+-[0-9a-f-]+-/, ""));
      setMessage("Download started.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Download failed."); }
    finally { setBusy(false); }
  };

  const createBackup = async () => {
    if (!userId) return;
    setBusy(true); setMessage("Creating a secure cloud backup…");
    let uploadedPath: string | null = null;
    try {
      const { data: rows, error: readError } = await supabase.from("globora_office_files")
        .select("module,name,content,created_at,updated_at").eq("user_id", userId);
      if (readError) throw readError;
      const snapshot = {
        app: "GLOBORA Office",
        schemaVersion: 1,
        userId,
        createdAt: new Date().toISOString(),
        files: (rows ?? []) as OfficeFile[]
      };
      const blob = new Blob([JSON.stringify(snapshot)], { type: "application/json" });
      if (blob.size > MAX_BACKUP_BYTES) throw new Error("Backup exceeds the 20 MB cloud backup limit.");
      const checksum = await sha256(blob);
      const path = userId + "/" + Date.now() + "-" + crypto.randomUUID() + ".globora-backup.json";
      uploadedPath = path;
      const { error: uploadError } = await supabase.storage.from(BACKUP_BUCKET).upload(path, blob, {
        upsert: false, contentType: "application/json"
      });
      if (uploadError) throw uploadError;
      const { error: recordError } = await supabase.from("user_backup_records").insert({
        user_id: userId, storage_path: path, backup_type: "office", checksum_sha256: checksum, file_size_bytes: blob.size
      });
      if (recordError) throw recordError;
      await refresh(userId);
      setMessage("Cloud backup created and verified · " + (rows?.length ?? 0) + " Office files.");
    } catch (error) {
      if (uploadedPath) await supabase.storage.from(BACKUP_BUCKET).remove([uploadedPath]);
      setMessage(error instanceof Error ? error.message : "Backup failed.");
    } finally { setBusy(false); }
  };

  const restoreBackup = async (backup: BackupRecord) => {
    if (!userId || !window.confirm("Restore this backup? Current Office files will be replaced by the saved snapshot. This cannot be undone.")) return;
    setBusy(true); setMessage("Downloading and validating backup…");
    try {
      const { data: blob, error: downloadError } = await supabase.storage.from(BACKUP_BUCKET).download(backup.storage_path);
      if (downloadError || !blob) throw downloadError ?? new Error("Backup file not found.");
      if (backup.checksum_sha256 && await sha256(blob) !== backup.checksum_sha256) throw new Error("Backup integrity check failed. Nothing was changed.");
      const snapshot = JSON.parse(await blob.text()) as { app?: string; schemaVersion?: number; userId?: string; files?: OfficeFile[] };
      if (snapshot.app !== "GLOBORA Office" || snapshot.schemaVersion !== 1 || snapshot.userId !== userId || !Array.isArray(snapshot.files)) {
        throw new Error("This backup is invalid or belongs to a different account.");
      }
      if (snapshot.files.some(file => !file || typeof file.module !== "string" || typeof file.name !== "string" || !file.content || typeof file.content !== "object")) {
        throw new Error("Backup contents are not valid. Nothing was changed.");
      }
      const { error: deleteError } = await supabase.from("globora_office_files").delete().eq("user_id", userId);
      if (deleteError) throw deleteError;
      if (snapshot.files.length) {
        const restored = snapshot.files.map(file => ({ ...file, user_id: userId, updated_at: new Date().toISOString() }));
        const { error: insertError } = await supabase.from("globora_office_files").insert(restored);
        if (insertError) throw insertError;
      }
      await refresh(userId);
      setMessage("Restore completed · " + snapshot.files.length + " Office files restored.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Restore failed."); }
    finally { setBusy(false); }
  };

  const remove = async (file: DriveFile) => {
    if (!userId || !window.confirm("Delete " + file.name + " from GLOBORA Cloud?")) return;
    setBusy(true);
    const { error } = await supabase.storage.from("globora-office-drive").remove([userId + "/" + file.name]);
    if (error) setMessage("Delete failed: " + error.message);
    else { await refresh(userId); setMessage("File deleted."); }
    setBusy(false);
  };

  return <section className="office-drive">
    <div className="drive-head"><div><h3>GLOBORA Cloud Drive</h3><p>Private file storage · Maximum 50 MB per file</p></div>
      <label className="office-xlsx-button">{busy ? "Working…" : "Upload files"}<input type="file" multiple hidden disabled={!userId || busy} onChange={e => { void upload(e.target.files); e.currentTarget.value = ""; }}/></label>
    </div>
    <p role="status" className="drive-status">{message}</p>
    {!userId ? <p>Sign in to use Cloud Drive and Backup.</p> : files.length ? <div className="database-table-wrap"><table><thead><tr><th>File</th><th>Size</th><th>Action</th></tr></thead><tbody>
      {files.map(file => <tr key={file.name}><td>{file.name.replace(/^\\d+-[0-9a-f-]+-/, "")}</td><td>{((file.metadata?.size ?? 0) / 1024).toFixed(1)} KB</td><td><button disabled={busy} onClick={() => void download(file)}>Download</button> <button disabled={busy} onClick={() => void remove(file)}>Delete</button></td></tr>)}
    </tbody></table></div> : <p>Your Cloud Drive is empty. Upload a document to begin.</p>}
    <div className="backup-panel">
      <div className="drive-head"><div><h3>Cloud Backup & Restore</h3><p>Secure snapshot of your GLOBORA Office files</p></div>
        <button className="office-xlsx-button" disabled={!userId || busy} onClick={() => void createBackup()}>{busy ? "Working…" : "Back up now"}</button>
      </div>
      <p className="drive-status">Backups are private to your signed-in account. Maximum backup size: 20 MB.</p>
      {!backups.length ? <p>No cloud backups yet.</p> : <div className="database-table-wrap"><table><thead><tr><th>Created</th><th>Size</th><th>Action</th></tr></thead><tbody>
        {backups.map(backup => <tr key={backup.id}><td>{new Date(backup.created_at).toLocaleString()}</td><td>{(backup.file_size_bytes / 1024).toFixed(1)} KB</td><td><button disabled={busy} onClick={() => void restoreBackup(backup)}>Restore</button></td></tr>)}
      </tbody></table></div>}
    </div>
  </section>;
}
