"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/office-supabase";

type EventRow = {
  id: string; title: string; description: string; starts_at: string; ends_at: string | null;
  timezone: string; location: string | null; recurrence_rule: string | null; reminder_minutes: number | null;
};
type EventDraft = { title: string; description: string; start: string; end: string; location: string; timezone: string; reminder: string };
type CalendarNotification = { id: string; event_id: string; title: string; body: string; scheduled_for: string; read_at: string | null };
const localDateTime = (value: Date) => new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const emptyDraft = (): EventDraft => ({
  title: "", description: "", start: localDateTime(new Date()), end: "", location: "",
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Dhaka", reminder: "15"
});
const icsEscape = (value: string) => value.replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\r?\n/g, "\\n");

export default function OfficeCalendar() {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [draft, setDraft] = useState<EventDraft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Loading calendar…");
  const [search, setSearch] = useState("");
  const [notifications, setNotifications] = useState<CalendarNotification[]>([]);
  const shownNotifications = useRef(new Set<string>());

  const refresh = useCallback(async () => {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { setEvents([]); setMessage("Sign in to sync calendar events."); return; }
    const { data, error } = await supabase.from("globora_office_calendar_events")
      .select("id,title,description,starts_at,ends_at,timezone,location,recurrence_rule,reminder_minutes")
      .eq("user_id", user.id).order("starts_at").limit(2000);
    if (error) { setMessage("Calendar database unavailable. Apply Office structured-data migration: " + error.message); return; }
    setEvents((data ?? []) as EventRow[]);
    setMessage((data ?? []).length + " calendar events loaded.");
  }, []);

  const refreshNotifications = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setNotifications([]); return; }
    const { data, error } = await supabase.from("globora_office_notifications")
      .select("id,event_id,title,body,scheduled_for,read_at").eq("user_id", user.id)
      .is("read_at", null).order("scheduled_for", { ascending: false }).limit(30);
    if (error) return;
    const pending = (data ?? []) as CalendarNotification[];
    setNotifications(pending);
    if ("Notification" in window && Notification.permission === "granted") {
      for (const item of pending) {
        if (shownNotifications.current.has(item.id)) continue;
        shownNotifications.current.add(item.id);
        const notice = new Notification("GLOBORA Calendar: " + item.title, { body: item.body || "Your event is coming up." });
        notice.onclick = () => { window.focus(); notice.close(); };
      }
    }
  }, []);

  const markNotificationRead = async (id: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("globora_office_notifications").update({ read_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id);
    if (!error) setNotifications(current => current.filter(item => item.id !== id));
  };

  const enableNotifications = async () => {
    if (!("Notification" in window)) { setMessage("This browser does not support desktop notifications."); return; }
    const permission = await Notification.requestPermission();
    setMessage(permission === "granted" ? "Browser notifications enabled while GLOBORA Calendar is open." : "Browser notification permission was not granted.");
    if (permission === "granted") await refreshNotifications();
  };

  useEffect(() => {
    void refresh();
    void refreshNotifications();
    const timer = window.setInterval(() => { void refreshNotifications(); }, 30000);
    return () => window.clearInterval(timer);
  }, [refresh, refreshNotifications]);

  const reset = () => { setDraft(emptyDraft()); setEditingId(null); };
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const start = new Date(draft.start);
    const end = draft.end ? new Date(draft.end) : null;
    const reminder = draft.reminder === "" ? null : Number(draft.reminder);
    if (!draft.title.trim() || !Number.isFinite(start.getTime()) || (end && (!Number.isFinite(end.getTime()) || end < start)) ||
        (reminder !== null && (!Number.isInteger(reminder) || reminder < 0 || reminder > 10080))) {
      setMessage("Check the event title, dates and reminder (0–10080 minutes).");
      return;
    }
    setBusy(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Sign in first.");
      const payload = {
        title: draft.title.trim(), description: draft.description, starts_at: start.toISOString(),
        ends_at: end?.toISOString() ?? null, timezone: draft.timezone.trim() || "UTC",
        location: draft.location.trim() || null, reminder_minutes: reminder,
        updated_at: new Date().toISOString()
      };
      if (editingId) {
        const { error } = await supabase.from("globora_office_calendar_events").update(payload).eq("id", editingId).eq("user_id", user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("globora_office_calendar_events").insert({ ...payload, user_id: user.id });
        if (error) throw error;
      }
      reset();
      await refresh();
      setMessage(editingId ? "Event updated." : "Event saved.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save event."); }
    finally { setBusy(false); }
  };

  const edit = (item: EventRow) => {
    setEditingId(item.id);
    setDraft({
      title: item.title, description: item.description, start: localDateTime(new Date(item.starts_at)),
      end: item.ends_at ? localDateTime(new Date(item.ends_at)) : "", location: item.location ?? "",
      timezone: item.timezone || "UTC", reminder: item.reminder_minutes === null ? "" : String(item.reminder_minutes)
    });
    setMessage("Editing event. Save changes or cancel.");
  };

  const remove = async (id: string) => {
    if (busy || !window.confirm("Delete this calendar event?")) return;
    setBusy(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Sign in first.");
      const { error } = await supabase.from("globora_office_calendar_events").delete().eq("id", id).eq("user_id", user.id);
      if (error) throw error;
      if (editingId === id) reset();
      await refresh();
      setMessage("Event deleted.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Delete failed."); }
    finally { setBusy(false); }
  };

  const exportIcs = () => {
    const stamp = (value: string) => new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//GLOBORA//Office Calendar//EN", "CALSCALE:GREGORIAN"];
    for (const item of filtered) {
      lines.push("BEGIN:VEVENT", "UID:" + item.id + "@globora", "DTSTAMP:" + stamp(new Date().toISOString()),
        "DTSTART:" + stamp(item.starts_at), ...(item.ends_at ? ["DTEND:" + stamp(item.ends_at)] : []),
        "SUMMARY:" + icsEscape(item.title), "DESCRIPTION:" + icsEscape(item.description),
        "LOCATION:" + icsEscape(item.location ?? ""), "END:VEVENT");
    }
    lines.push("END:VCALENDAR");
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "GLOBORA-calendar.ics"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const filtered = events.filter(item => (item.title + " " + item.description + " " + (item.location ?? "")).toLowerCase().includes(search.toLowerCase()));
  return <div className="office-calendar">
    <form onSubmit={save}>
      <input required maxLength={180} value={draft.title} onChange={e => setDraft(v => ({ ...v, title: e.target.value }))} placeholder="Event title"/>
      <label>Start<input required type="datetime-local" value={draft.start} onChange={e => setDraft(v => ({ ...v, start: e.target.value }))}/></label>
      <label>End<input type="datetime-local" value={draft.end} onChange={e => setDraft(v => ({ ...v, end: e.target.value }))}/></label>
      <input maxLength={180} value={draft.location} onChange={e => setDraft(v => ({ ...v, location: e.target.value }))} placeholder="Location"/>
      <input value={draft.timezone} onChange={e => setDraft(v => ({ ...v, timezone: e.target.value }))} placeholder="IANA timezone (e.g. Asia/Dhaka)"/>
      <select value={draft.reminder} onChange={e => setDraft(v => ({ ...v, reminder: e.target.value }))}><option value="5">Reminder 5 min</option><option value="15">Reminder 15 min</option><option value="30">Reminder 30 min</option><option value="60">Reminder 1 hour</option><option value="1440">Reminder 1 day</option><option value="">No reminder</option></select>
      <textarea value={draft.description} onChange={e => setDraft(v => ({ ...v, description: e.target.value }))} placeholder="Description or notes"/>
      <button disabled={busy}>{busy ? "Saving…" : editingId ? "Save event" : "Add event"}</button>
      {editingId && <button type="button" disabled={busy} onClick={reset}>Cancel edit</button>}
    </form>
    <div className="calendar-head"><b>Saved events ({filtered.length})</b><button type="button" onClick={exportIcs}>Export .ics</button></div>
    <section className="calendar-reminders">
      <div><b>Reminders & Notifications</b><button type="button" onClick={() => void enableNotifications()}>Enable browser notifications</button></div>
      <small>Reminders are queued by the server every minute. Browser alerts are shown while this calendar is open and notification permission is granted.</small>
      {notifications.map(item => <article key={item.id}><div><b>{item.title}</b><small>{new Date(item.scheduled_for).toLocaleString()}</small><p>{item.body}</p></div><button type="button" onClick={() => void markNotificationRead(item.id)}>Mark read</button></article>)}
      {!notifications.length && <small>No pending reminders.</small>}
    </section>
    <input className="calendar-search" aria-label="Search calendar" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search events"/>
    {filtered.map(item => <article key={item.id}><div><b>{item.title}</b><small>{new Date(item.starts_at).toLocaleString()} · {item.timezone}{item.location ? " · " + item.location : ""}</small><p>{item.description}</p>{item.reminder_minutes !== null && <small>Reminder preference: {item.reminder_minutes} minutes before</small>}</div><div className="event-actions"><button type="button" disabled={busy} onClick={() => edit(item)}>Edit</button><button type="button" disabled={busy} onClick={() => void remove(item.id)}>Delete</button></div></article>)}
    <p role="status" aria-live="polite">{message}</p>
    <style jsx>{`.office-calendar{padding:14px}.office-calendar form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.office-calendar input,.office-calendar select,.office-calendar textarea{min-width:0;padding:9px;border:1px solid #dfe5ef;border-radius:7px;font-size:11px}.office-calendar label{display:grid;gap:4px;font-size:10px;color:#77849a}.office-calendar textarea{grid-column:1/-1;min-height:60px}.office-calendar form button,.calendar-head button,.office-calendar article button{padding:8px 11px;border:1px solid #e2e7f0;border-radius:7px;background:#fff;color:#5366b8;font-size:10px}.office-calendar form button:first-of-type{background:#4c60d2;color:white}.calendar-head{display:flex;justify-content:space-between;align-items:center;margin:15px 0 8px;font-size:11px}.calendar-search{width:100%;margin-bottom:8px}.calendar-reminders{margin:12px 0;padding:10px;border:1px solid #e6eaf2;border-radius:8px}.calendar-reminders>div{display:flex;justify-content:space-between;gap:8px;align-items:center}.calendar-reminders button{padding:6px 9px;border:1px solid #dce2ec;border-radius:7px;background:white;color:#5366b8;font-size:10px}.calendar-reminders>small{display:block;font-size:10px;color:#8491a7;margin-top:6px}.calendar-reminders article{display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid #edf0f5}.calendar-reminders article b,.calendar-reminders article small{display:block}.office-calendar article{display:flex;justify-content:space-between;gap:10px;padding:11px 0;border-top:1px solid #edf0f5}.office-calendar article b,.office-calendar article small{display:block}.office-calendar article small{font-size:10px;color:#8491a7;margin-top:4px}.office-calendar article p,.office-calendar>p{font-size:11px;color:#78869c}.event-actions{display:flex;gap:5px;align-items:flex-start}.office-calendar article button{align-self:flex-start}@media(max-width:600px){.office-calendar form{grid-template-columns:1fr}}`}</style>
  </div>;
}
