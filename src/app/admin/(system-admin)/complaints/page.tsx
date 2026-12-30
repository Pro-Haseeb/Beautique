/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Note = { id: string; body: string; createdAt: string; admin: { name: string } };
type Complaint = {
  id: string;
  reference: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  bookingReference: string | null;
  status: "NEW" | "UNDER_REVIEW" | "RESOLVED" | "REJECTED";
  isRead: boolean;
  archived: boolean;
  createdAt: string;
  salon: { id: string; name: string; slug: string } | null;
  notes: Note[];
};

const statusLabel = (status: Complaint["status"]) => status.replace("_", " ");

function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `92${digits.slice(1)}`;
  if (digits.startsWith("92")) return digits;
  return digits;
}

export default function ComplaintsPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [selected, setSelected] = useState<Complaint | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [archived, setArchived] = useState("false");
  const [applied, setApplied] = useState({ search: "", status: "ALL", from: "", to: "", archived: "false" });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), ...applied });
    try {
      const response = await fetch(`/api/admin/complaints?${params}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to load complaints.");
      setComplaints(body.data);
      setPages(Math.max(1, body.pagination.pages));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load complaints.");
    } finally {
      setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => { void load(); }, [load]);

  async function update(action: string, extra: Record<string, string> = {}) {
    if (!selected) return false;
    setError("");
    try {
      const response = await fetch("/api/admin/complaints", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selected.id, action, ...extra }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to update complaint.");
      setSelected(body.data);
      window.dispatchEvent(new Event("complaints-updated"));
      await load();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update complaint.");
      return false;
    }
  }

  async function openComplaint(complaint: Complaint) {
    setSelected(complaint);
    setNote("");
    if (!complaint.isRead) {
      try {
        const response = await fetch("/api/admin/complaints", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: complaint.id, action: "read" }),
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Unable to mark complaint as read.");
        setSelected(body.data);
        window.dispatchEvent(new Event("complaints-updated"));
        await load();
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Unable to mark complaint as read.");
      }
    }
  }

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !note.trim()) return;
    setSavingNote(true);
    if (await update("note", { note: note.trim() })) setNote("");
    setSavingNote(false);
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setApplied({ search: search.trim(), status, from, to, archived });
  }

  return (
    <section>
      <p className="eyebrow">Customer support</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Complaints &amp; queries</h1>
          <p className="mt-2 text-sm text-muted">Review messages saved through the existing Contact Us form.</p>
        </div>
      </div>
      <form onSubmit={applyFilters} className="mt-6 grid gap-3 rounded-2xl border bg-white p-4 sm:grid-cols-2 xl:grid-cols-6">
        <label className="xl:col-span-2"><span className="mb-1 block text-xs font-bold">Search</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, email, subject or reference" className="w-full rounded-xl border px-3 py-2.5" /></label>
        <label><span className="mb-1 block text-xs font-bold">Status</span><select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full rounded-xl border px-3 py-2.5"><option value="ALL">All statuses</option><option value="NEW">New</option><option value="UNDER_REVIEW">Under review</option><option value="RESOLVED">Resolved</option><option value="REJECTED">Rejected</option></select></label>
        <label><span className="mb-1 block text-xs font-bold">From</span><input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="w-full rounded-xl border px-3 py-2.5" /></label>
        <label><span className="mb-1 block text-xs font-bold">To</span><input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="w-full rounded-xl border px-3 py-2.5" /></label>
        <div className="flex items-end gap-2"><label className="min-w-0 flex-1"><span className="mb-1 block text-xs font-bold">Archive</span><select value={archived} onChange={(event) => setArchived(event.target.value)} className="w-full rounded-xl border px-3 py-2.5"><option value="false">Active</option><option value="true">Archived</option><option value="all">All</option></select></label><button className="rounded-xl bg-charcoal px-4 py-2.5 text-sm font-bold text-white">Apply</button></div>
      </form>

      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="mt-5 space-y-3">
        {loading ? <p className="rounded-2xl border bg-white p-6 text-sm text-muted">Loading complaints…</p>
          : complaints.map((complaint) => (
            <article key={complaint.id} className={`rounded-2xl border bg-white p-4 sm:p-5 ${!complaint.isRead ? "border-l-4 border-l-rose" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">{complaint.subject}</h2><span className="rounded-full bg-[#f7f5f1] px-2.5 py-1 text-[11px] font-bold">{statusLabel(complaint.status)}</span>{!complaint.isRead && <span className="text-xs font-bold text-rose">Unread</span>}</div>
                  <p className="mt-1 break-all text-sm text-muted">{complaint.reference} · {complaint.name} · {complaint.email}</p>
                  <p className="mt-1 text-xs text-muted">{new Date(complaint.createdAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}{complaint.salon ? ` · ${complaint.salon.name}` : ""}</p>
                </div>
                <button onClick={() => void openComplaint(complaint)} className="rounded-xl border px-4 py-2 text-sm font-bold">Review message</button>
              </div>
              <p className="mt-3 line-clamp-2 whitespace-pre-wrap text-sm text-muted">{complaint.message}</p>
            </article>
          ))}
        {!loading && complaints.length === 0 && <p className="rounded-2xl border bg-white p-8 text-center text-sm text-muted">No complaints match these filters.</p>}
      </div>
      <div className="mt-5 flex items-center justify-between">
        <button disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-xl border bg-white px-4 py-2 text-sm disabled:opacity-40">Previous</button>
        <span className="text-sm text-muted">Page {page} of {pages}</span>
        <button disabled={page >= pages || loading} onClick={() => setPage((value) => Math.min(pages, value + 1))} className="rounded-xl border bg-white px-4 py-2 text-sm disabled:opacity-40">Next</button>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="complaint-heading" className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div><p className="eyebrow">{selected.reference}</p><h2 id="complaint-heading" className="mt-1 font-display text-3xl">{selected.subject}</h2></div>
              <button onClick={() => setSelected(null)} aria-label="Close complaint" className="rounded-lg border px-3 py-2 text-sm">Close</button>
            </div>
            <dl className="mt-5 grid gap-3 rounded-xl bg-[#f7f5f1] p-4 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-muted">Customer</dt><dd className="mt-1 font-bold">{selected.name}</dd></div>
              <div><dt className="text-xs text-muted">Email</dt><dd className="mt-1 break-all">{selected.email}</dd></div>
              <div><dt className="text-xs text-muted">Phone</dt><dd className="mt-1">{selected.phone || "Not provided"}</dd></div>
              <div><dt className="text-xs text-muted">Submitted</dt><dd className="mt-1">{new Date(selected.createdAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</dd></div>
              <div><dt className="text-xs text-muted">Associated salon</dt><dd className="mt-1">{selected.salon?.name || "Not specified"}</dd></div>
              <div><dt className="text-xs text-muted">Booking reference</dt><dd className="mt-1">{selected.bookingReference || "Not specified"}</dd></div>
            </dl>
            <h3 className="mt-5 text-sm font-bold">Message</h3>
            <p className="mt-2 whitespace-pre-wrap rounded-xl border p-4 text-sm leading-6">{selected.message}</p>

            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent(`Re: ${selected.subject}`)}`} className="rounded-xl bg-charcoal px-4 py-2.5 text-sm font-bold text-white">Reply by email</a>
              {selected.phone && <a target="_blank" rel="noreferrer" href={`https://wa.me/${whatsappNumber(selected.phone)}?text=${encodeURIComponent(`Hello ${selected.name}, regarding your message ${selected.reference}: `)}`} className="rounded-xl border px-4 py-2.5 text-sm font-bold">Open WhatsApp</a>}
              <button onClick={() => void update(selected.isRead ? "unread" : "read")} className="rounded-xl border px-4 py-2.5 text-sm">{selected.isRead ? "Mark unread" : "Mark read"}</button>
            </div>
            <div className="mt-5 flex flex-wrap items-end gap-3">
              <label className="min-w-48 flex-1"><span className="mb-1 block text-xs font-bold">Status</span><select disabled={selected.archived} value={selected.status} onChange={(event) => void update("status", { status: event.target.value })} className="w-full rounded-xl border px-3 py-2.5 disabled:bg-gray-100"><option value="NEW">New</option><option value="UNDER_REVIEW">Under review</option><option value="RESOLVED">Resolved</option><option value="REJECTED">Rejected</option></select></label>
              {selected.archived
                ? <button onClick={() => void update("unarchive")} className="rounded-xl border px-4 py-2.5 text-sm font-bold">Unarchive</button>
                : <button disabled={selected.status !== "RESOLVED"} onClick={() => void update("archive")} className="rounded-xl border px-4 py-2.5 text-sm font-bold disabled:opacity-40">Archive resolved</button>}
            </div>
            <form onSubmit={addNote} className="mt-6 border-t pt-5">
              <label className="block text-sm font-bold" htmlFor="admin-note">Internal administrative note</label>
              <textarea id="admin-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} rows={3} className="mt-2 w-full rounded-xl border p-3 text-sm" placeholder="Visible only to System Admins" />
              <button disabled={savingNote || !note.trim()} className="mt-2 rounded-xl bg-charcoal px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40">{savingNote ? "Saving…" : "Add internal note"}</button>
            </form>
            <div className="mt-5 space-y-2">
              <h3 className="text-sm font-bold">Internal notes</h3>
              {selected.notes.map((item) => <div key={item.id} className="rounded-xl bg-[#f7f5f1] p-3 text-sm"><p className="whitespace-pre-wrap">{item.body}</p><p className="mt-2 text-xs text-muted">{item.admin.name} · {new Date(item.createdAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</p></div>)}
              {!selected.notes.length && <p className="text-sm text-muted">No internal notes.</p>}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
