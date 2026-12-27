"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/office-supabase";
import { stringifyCsv } from "./csv-utils.mjs";

type Question = { id: number; label: string; type: "text" | "number" | "date" | "choice"; required: boolean; options: string };
type ResponseRow = { id: string; answers: Record<string, unknown>; submitted_at: string };

export default function OfficeFormResponses({ questions, formName }: { questions: Question[]; formName: string }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [responses, setResponses] = useState<ResponseRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Checking form responses…");
  const formId = "globora-office-main-form";

  const refresh = async (uid: string) => {
    const { data, error } = await supabase.from("globora_office_form_responses").select("id,answers,submitted_at").eq("user_id", uid).eq("form_module_id", formId).order("submitted_at", { ascending: false }).limit(100);
    if (error) { setMessage("Response list unavailable: " + error.message); return; }
    setResponses((data ?? []) as ResponseRow[]);
    setMessage((data ?? []).length + " saved responses");
  };
  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!alive) return;
      const uid = data.user?.id ?? null;
      setUserId(uid);
      if (uid) void refresh(uid); else setMessage("Sign in to save and review form responses.");
    }).catch(() => { if (alive) setMessage("Could not check account."); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id ?? null;
      setUserId(uid);
      if (uid) void refresh(uid); else { setResponses([]); setMessage("Sign in to save and review form responses."); }
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);

  const exportResponses = () => {
    const headers = ["Submitted at", ...questions.map(question => question.label)];
    const rows = responses.map(response => [
      response.submitted_at,
      ...questions.map(question => {
        const answer = response.answers[String(question.id)];
        return answer && typeof answer === "object" && "value" in answer
          ? String((answer as { value: unknown }).value ?? "")
          : String(answer ?? "");
      })
    ]);
    const csv = "\\uFEFF" + stringifyCsv([headers, ...rows]);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "GLOBORA-form-responses.csv"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userId) { setMessage("Please sign in before submitting."); return; }
    const missing = questions.find(q => q.required && !String(answers[String(q.id)] ?? "").trim());
    if (missing) { setMessage("Required: " + missing.label); return; }
    setBusy(true);
    const payload = Object.fromEntries(questions.map(q => [String(q.id), { label: q.label, value: answers[String(q.id)] ?? "" }]));
    const { error } = await supabase.from("globora_office_form_responses").insert({
      user_id: userId, form_module_id: formId, form_name: formName || "Untitled form", answers: payload
    });
    if (error) setMessage("Submission failed: " + error.message);
    else { setAnswers({}); await refresh(userId); setMessage("Response submitted and saved."); }
    setBusy(false);
  };

  return <section className="office-form-responses">
    <h3>Form preview & responses</h3>
    <form onSubmit={submit}>
      {questions.map(q => <label key={q.id}>{q.label}{q.required ? " *" : ""}
        {q.type === "choice" ? <select required={q.required} value={answers[String(q.id)] ?? ""} onChange={e => setAnswers(v => ({ ...v, [String(q.id)]: e.target.value }))}><option value="">Choose…</option>{q.options.split(",").map(x => x.trim()).filter(Boolean).map(x => <option key={x} value={x}>{x}</option>)}</select> :
          <input required={q.required} type={q.type === "number" ? "number" : q.type === "date" ? "date" : "text"} value={answers[String(q.id)] ?? ""} onChange={e => setAnswers(v => ({ ...v, [String(q.id)]: e.target.value }))}/>}
      </label>)}
      <button type="submit" disabled={busy || questions.length === 0 || !userId}>{busy ? "Saving…" : "Submit response"}</button>
    </form>
    <p role="status">{message}</p>
    <div className="responses-head"><h4>Saved responses ({responses.length})</h4><button type="button" disabled={!responses.length} onClick={exportResponses}>Export CSV</button></div>
    {responses.map(row => <details key={row.id}><summary>{new Date(row.submitted_at).toLocaleString()}</summary><pre>{JSON.stringify(row.answers, null, 2)}</pre></details>)}
    <style jsx>{`.office-form-responses{margin-top:18px;padding:14px;border:1px solid #e4e8f0;border-radius:12px}.office-form-responses h3,.office-form-responses h4{margin:0 0 10px}.responses-head{display:flex;justify-content:space-between;align-items:center}.responses-head button{padding:7px 10px;border:1px solid #dce2ec;border-radius:7px;background:white;color:#4059b8;font-size:11px}.office-form-responses form{display:grid;gap:9px}.office-form-responses label{display:grid;gap:4px;font-size:12px}.office-form-responses input,.office-form-responses select{padding:9px;border:1px solid #dce2ec;border-radius:7px;min-width:0}.office-form-responses button{padding:9px 12px;border:0;border-radius:8px;background:#4059b8;color:white}.office-form-responses p{font-size:12px}.office-form-responses details{padding:7px;border-top:1px solid #edf0f5}.office-form-responses pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px}`}</style>
  </section>;
}
