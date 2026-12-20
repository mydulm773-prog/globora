"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type DriveFile = { name: string; id?: string | null; metadata?: { size?: number; mimetype?: string } | null; created_at?: string | null; }

export default function OfficeDrive() {
  const [userId, setUserId] = useState<string | null>(null);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Checking account…");

  const refresh = useCallback(async (uid: string) => {
    const { data, error } = await supabase.storage.from("globora-office-drive").list(uid, {
      limit: 200, sortBy: { column: "created_at", order: "desc" }
    });
    if (error) { setMessage("Cloud list failed: " + error.message); return; }
    setFiles((data ?? []).filter(item => item.name && !item.name.startsWith(".")).map(item => ({...item, name:item.name})));
    setMessage("GLOBORA Cloud Drive · " + (data?.length ?? 0) + " files");
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data, error }) => {
      if (!alive) return;
      const uid = data.user?.id ?? null;
      setUserId(uid);
      if (uid) void refresh(uid);
      else setMessage(error ? "Account check failed: " + error.message : "Sign in to use private Cloud Drive.");
    }).catch(() => { if (alive) setMessage("Could not check account."); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id ?? null;
      setUserId(uid);
      if (uid) void refresh(uid);
      else { setFiles([]); setMessage("Sign in to use private Cloud Drive."); }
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
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = file.name.replace(/^\\d+-[0-9a-f-]+-/, "");
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Download started.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Download failed."); }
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
    {!userId ? <p>Sign in to upload and manage private files.</p> : files.length ? <div className="database-table-wrap"><table><thead><tr><th>File</th><th>Size</th><th>Action</th></tr></thead><tbody>
      {files.map(file => <tr key={file.name}><td>{file.name.replace(/^\\d+-[0-9a-f-]+-/, "")}</td><td>{((file.metadata?.size ?? 0) / 1024).toFixed(1)} KB</td><td><button disabled={busy} onClick={() => void download(file)}>Download</button> <button disabled={busy} onClick={() => void remove(file)}>Delete</button></td></tr>)}
    </tbody></table></div> : <p>Your Cloud Drive is empty. Upload a document to begin.</p>}
  </section>;
}
