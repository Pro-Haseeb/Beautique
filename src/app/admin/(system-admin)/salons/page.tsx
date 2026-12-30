/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Image from "next/image";

type Salon = {
  id: string;
  name: string;
  slug: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  active: boolean;
  archived: boolean;
  createdAt: string;
  rejectionReason: string | null;
  suspensionReason: string | null;
  _count?: { services: number; salonAdmins: number; appointments: number };
  settings?: { name: string; tagline: string; phone: string | null; email: string | null; address: string | null; openTime: string; closeTime: string; workingDays: string[]; whatsapp: string | null; instagram: string | null; facebook: string | null; description: string | null }[];
  services?: { id: string; name: string; price: number; durationMin: number; gender: string; active: boolean; description: string | null; includedDetails: string[]; category: { name: string } | null; variations: { id: string; name: string; price: number | null; durationMin: number | null }[] }[];
  salonAdmins?: { id: string; name: string; email: string; active: boolean; createdAt: string }[];
  registrationDecisions?: { id: string; decision: string; reason: string | null; createdAt: string; admin: { name: string } }[];
};

export default function SystemSalonManagementPage() {
  const [salons, setSalons] = useState<Salon[]>([]);
  const [selected, setSelected] = useState<Salon | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [archived, setArchived] = useState("false");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), archived });
    if (search.trim()) params.set("search", search.trim());
    if (status) params.set("status", status);
    try {
      const response = await fetch(`/api/admin/salons?${params}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to load salons.");
      setSalons(body.data);
      setPages(Math.max(1, body.pagination.pages));
      setTotal(body.pagination.total);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load salons.");
    } finally {
      setLoading(false);
    }
  }, [archived, page, search, status]);

  useEffect(() => { void load(); }, [load]);

  async function viewDetails(id: string) {
    setError("");
    try {
      const response = await fetch(`/api/admin/salons?id=${encodeURIComponent(id)}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to load salon details.");
      setSelected(body.data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load salon details.");
    }
  }

  async function action(salon: Salon, nextAction: "approve" | "reject" | "suspend" | "reactivate" | "archive" | "unarchive") {
    const reason = nextAction === "reject" || nextAction === "suspend" ? window.prompt(`Reason for ${nextAction}:`)?.trim() || "" : "";
    if ((nextAction === "reject" || nextAction === "suspend") && reason.length < 3) {
      setError("A reason of at least 3 characters is required.");
      return;
    }
    if (!window.confirm(`Confirm ${nextAction} for ${salon.name}?`)) return;
    setError("");
    try {
      const response = await fetch("/api/admin/salons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: salon.id, action: nextAction, ...(reason ? { reason } : {}) }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || `Unable to ${nextAction} salon.`);
      if (selected?.id === salon.id) await viewDetails(salon.id);
      await load();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Salon action failed.");
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    void load();
  }

  return (
    <section>
      <p className="eyebrow">Platform</p>
      <h1 className="mt-2 font-display text-4xl">Manage salons</h1>
      <form onSubmit={submitSearch} className="mt-6 grid gap-3 rounded-2xl border bg-white p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
        <label><span className="mb-1 block text-xs font-bold">Search</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Salon, owner, email, phone or city" className="w-full rounded-xl border px-4 py-2.5" /></label>
        <label><span className="mb-1 block text-xs font-bold">Status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="w-full rounded-xl border px-4 py-2.5"><option value="">All statuses</option><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="SUSPENDED">Suspended</option></select></label>
        <label><span className="mb-1 block text-xs font-bold">Records</span><select value={archived} onChange={(event) => { setArchived(event.target.value); setPage(1); }} className="w-full rounded-xl border px-4 py-2.5"><option value="false">Active records</option><option value="true">Archived</option><option value="all">All records</option></select></label>
        <button className="self-end rounded-xl bg-charcoal px-5 py-2.5 text-sm font-bold text-white">Search</button>
      </form>
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted"><span>{total} salon record(s)</span><span>Page {page} of {pages}</span></div>
      <div className="mt-3 overflow-x-auto rounded-2xl border bg-white">
        <table className="w-full min-w-[1000px] text-left text-sm">
          <thead className="bg-[#faf9f7]"><tr>{["Salon", "Owner", "Contact", "City", "Registered", "Status", "Services", "Actions"].map((label) => <th key={label} className="p-4">{label}</th>)}</tr></thead>
          <tbody>{loading ? <tr><td colSpan={8} className="p-6 text-muted">Loading salons…</td></tr> : salons.map((salon) => (
            <tr key={salon.id} className="border-t">
              <td className="p-4"><p className="font-bold">{salon.name}</p><p className="text-xs text-muted">{salon.slug}</p></td>
              <td className="p-4">{salon.ownerName}</td><td className="p-4"><p>{salon.email}</p><p className="text-xs text-muted">{salon.phone}</p></td>
              <td className="p-4">{salon.city}</td><td className="p-4">{new Date(salon.createdAt).toLocaleDateString("en-PK")}</td>
              <td className="p-4">{salon.archived ? "ARCHIVED" : salon.status}</td><td className="p-4">{salon._count?.services ?? "—"}</td>
              <td className="space-x-3 whitespace-nowrap p-4">
                <button onClick={() => void viewDetails(salon.id)} className="font-bold text-blue-800">View profile</button>
                {!salon.archived && salon.status === "PENDING" && <><button onClick={() => void action(salon, "approve")} className="font-bold text-green-700">Approve</button><button onClick={() => void action(salon, "reject")} className="text-red-700">Reject</button></>}
                {!salon.archived && salon.status === "APPROVED" && <button onClick={() => void action(salon, "suspend")} className="text-red-700">Suspend</button>}
                {!salon.archived && salon.status === "SUSPENDED" && <button onClick={() => void action(salon, "reactivate")} className="font-bold text-green-700">Reactivate</button>}
                {salon.archived
                  ? <button onClick={() => void action(salon, "unarchive")} className="font-bold text-green-700">Unarchive</button>
                  : <button onClick={() => void action(salon, "archive")} className="text-muted">Archive</button>}
              </td>
            </tr>
          ))}</tbody>
        </table>
        {!loading && salons.length === 0 && <p className="p-6 text-sm text-muted">No salons match these filters.</p>}
      </div>
      <div className="mt-4 flex justify-between">
        <button disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-xl border bg-white px-4 py-2 text-sm disabled:opacity-40">Previous</button>
        <button disabled={page >= pages || loading} onClick={() => setPage((value) => Math.min(pages, value + 1))} className="rounded-xl border bg-white px-4 py-2 text-sm disabled:opacity-40">Next</button>
      </div>

      {selected && <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="salon-profile-heading" className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7">
          <div className="flex items-start justify-between gap-3"><div><p className="eyebrow">Salon profile · {selected.status}</p><h2 id="salon-profile-heading" className="mt-1 font-display text-3xl">{selected.name}</h2></div><button onClick={() => setSelected(null)} className="rounded-lg border px-3 py-2 text-sm">Close</button></div>
          <dl className="mt-5 grid gap-3 rounded-xl bg-[#f7f5f1] p-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-muted">Owner</dt><dd className="mt-1 font-bold">{selected.ownerName}</dd></div><div><dt className="text-xs text-muted">Business email</dt><dd className="mt-1 break-all">{selected.email}</dd></div>
            <div><dt className="text-xs text-muted">Phone</dt><dd className="mt-1">{selected.phone}</dd></div><div><dt className="text-xs text-muted">Address</dt><dd className="mt-1">{selected.address}, {selected.city}</dd></div>
            <div><dt className="text-xs text-muted">Public profile</dt><dd className="mt-1">{selected.slug}</dd></div><div><dt className="text-xs text-muted">Created</dt><dd className="mt-1">{new Date(selected.createdAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</dd></div>
            {selected.rejectionReason && <div><dt className="text-xs text-muted">Rejection reason</dt><dd className="mt-1">{selected.rejectionReason}</dd></div>}
            {selected.suspensionReason && <div><dt className="text-xs text-muted">Suspension reason</dt><dd className="mt-1">{selected.suspensionReason}</dd></div>}
          </dl>
          {(selected.logoUrl || selected.coverImageUrl) && <div className="mt-4 flex flex-wrap gap-3">
            {selected.logoUrl && <Image src={selected.logoUrl} alt={`${selected.name} logo`} width={96} height={96} unoptimized className="size-24 rounded-xl border object-contain" />}
            {selected.coverImageUrl && <Image src={selected.coverImageUrl} alt={`${selected.name} cover`} width={480} height={120} unoptimized className="h-24 max-w-full rounded-xl border object-cover" />}
          </div>}
          <h3 className="mt-5 text-sm font-bold">Business description</h3><p className="mt-2 whitespace-pre-wrap rounded-xl border p-4 text-sm">{selected.description || "No description provided."}</p>
          {selected.settings?.[0] && <><h3 className="mt-5 text-sm font-bold">Business settings</h3><dl className="mt-2 grid gap-3 rounded-xl border p-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-muted">Public name and tagline</dt><dd className="mt-1">{selected.settings[0].name} · {selected.settings[0].tagline}</dd></div>
            <div><dt className="text-xs text-muted">Business hours</dt><dd className="mt-1">{selected.settings[0].openTime}–{selected.settings[0].closeTime}</dd></div>
            <div><dt className="text-xs text-muted">Working days</dt><dd className="mt-1">{selected.settings[0].workingDays.join(", ")}</dd></div>
            <div><dt className="text-xs text-muted">Contact details</dt><dd className="mt-1">{selected.settings[0].phone || selected.phone} · {selected.settings[0].email || selected.email}</dd></div>
            <div><dt className="text-xs text-muted">WhatsApp</dt><dd className="mt-1">{selected.settings[0].whatsapp || "Not provided"}</dd></div>
            <div><dt className="text-xs text-muted">Social profiles</dt><dd className="mt-1">{[selected.settings[0].instagram, selected.settings[0].facebook].filter(Boolean).join(" · ") || "Not provided"}</dd></div>
          </dl>{selected.settings[0].description && <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{selected.settings[0].description}</p>}</>}
          <h3 className="mt-5 text-sm font-bold">Services ({selected.services?.length ?? 0})</h3>
          <div className="mt-2 divide-y rounded-xl border">{selected.services?.map((service) => <div key={service.id} className="p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{service.name}</strong><span>{service.category?.name || "Uncategorized"} · PKR {service.price.toLocaleString()} · {service.durationMin} min · {service.gender} · {service.active ? "Active" : "Inactive"}</span></div>{service.description && <p className="mt-1 whitespace-pre-wrap text-muted">{service.description}</p>}{service.includedDetails.length > 0 && <p className="mt-1 text-xs text-muted">Includes: {service.includedDetails.join(", ")}</p>}{service.variations.map((variation) => <p key={variation.id} className="mt-1 text-xs text-muted">{variation.name}{variation.price !== null ? ` · PKR ${variation.price.toLocaleString()}` : ""}{variation.durationMin !== null ? ` · ${variation.durationMin} min` : ""}</p>)}</div>)}</div>
          <h3 className="mt-5 text-sm font-bold">Salon administrator accounts</h3>
          <div className="mt-2 space-y-2">{selected.salonAdmins?.map((account) => <p key={account.id} className="rounded-xl border p-3 text-sm">{account.name} · {account.email} · {account.active ? "Active" : "Inactive"}</p>)}{!selected.salonAdmins?.length && <p className="text-sm text-muted">No administrator account is linked.</p>}</div>
          {selected.registrationDecisions?.length ? <><h3 className="mt-5 text-sm font-bold">Registration decisions</h3>{selected.registrationDecisions.map((decision) => <p key={decision.id} className="mt-2 rounded-xl bg-[#f7f5f1] p-3 text-sm">{decision.decision} by {decision.admin.name} · {new Date(decision.createdAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}{decision.reason ? ` · ${decision.reason}` : ""}</p>)}</> : null}
          <div className="mt-5 flex flex-wrap gap-2">
            {!selected.archived && selected.status === "APPROVED" && <button onClick={() => void action(selected, "suspend")} className="rounded-xl border border-red-200 px-4 py-2.5 text-sm text-red-700">Suspend salon</button>}
            {!selected.archived && selected.status === "SUSPENDED" && <button onClick={() => void action(selected, "reactivate")} className="rounded-xl border px-4 py-2.5 text-sm font-bold text-green-700">Reactivate salon</button>}
            {selected.archived ? <button onClick={() => void action(selected, "unarchive")} className="rounded-xl border px-4 py-2.5 text-sm font-bold text-green-700">Unarchive salon</button> : <button onClick={() => void action(selected, "archive")} className="rounded-xl border px-4 py-2.5 text-sm">Archive salon</button>}
          </div>
        </section>
      </div>}
    </section>
  );
}
