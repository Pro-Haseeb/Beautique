/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useState } from "react";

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
  status: string;
  createdAt: string;
  services?: { id: string; name: string; price: number; durationMin: number; active: boolean; description: string | null; variations: { id: string; name: string; price: number | null; durationMin: number | null }[] }[];
  salonAdmins?: { id: string; name: string; email: string; active: boolean; createdAt: string }[];
  registrationDecisions?: { id: string; decision: string; reason: string | null; createdAt: string; admin: { name: string; email: string } }[];
};
type Decision = { id: string; decision: string; reason: string | null; createdAt: string; salon: { id: string; name: string; email: string; status: string }; admin: { name: string; email: string } };

export default function RegistrationRequestsPage() {
  const [requests, setRequests] = useState<Salon[]>([]);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [requestPage, setRequestPage] = useState(1);
  const [requestPages, setRequestPages] = useState(1);
  const [decisionPage, setDecisionPage] = useState(1);
  const [decisionPages, setDecisionPages] = useState(1);
  const [selected, setSelected] = useState<Salon | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [requestsResponse, decisionsResponse] = await Promise.all([
        fetch(`/api/admin/salons?status=PENDING&archived=false&page=${requestPage}`),
        fetch(`/api/admin/registration-decisions?page=${decisionPage}`),
      ]);
      const [requestsBody, decisionsBody] = await Promise.all([requestsResponse.json(), decisionsResponse.json()]);
      if (!requestsResponse.ok) throw new Error(requestsBody.error || "Unable to load registration requests.");
      if (!decisionsResponse.ok) throw new Error(decisionsBody.error || "Unable to load registration decisions.");
      setRequests(requestsBody.data);
      setRequestPages(Math.max(1, requestsBody.pagination.pages));
      setDecisions(decisionsBody.data);
      setDecisionPages(Math.max(1, decisionsBody.pagination.pages));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load registration requests.");
    } finally {
      setLoading(false);
    }
  }, [decisionPage, requestPage]);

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

  async function decide(salon: Salon, action: "approve" | "reject") {
    const reason = action === "reject" ? window.prompt("Enter the reason for rejecting this registration:")?.trim() || "" : "";
    if (action === "reject" && reason.length < 3) {
      setError("A rejection reason of at least 3 characters is required.");
      return;
    }
    if (!window.confirm(`${action === "approve" ? "Approve" : "Reject"} ${salon.name}'s registration?`)) return;
    setError("");
    try {
      const response = await fetch("/api/admin/salons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: salon.id, action, ...(action === "reject" ? { reason } : {}) }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to update registration.");
      if (selected?.id === salon.id) setSelected(null);
      await load();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Unable to update registration.");
    }
  }

  return (
    <section>
      <p className="eyebrow">Salon onboarding</p>
      <h1 className="mt-2 font-display text-4xl">Registration requests</h1>
      <p className="mt-2 text-sm text-muted">Review submitted salon and owner information, then record an approval decision.</p>
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <h2 className="mt-7 font-bold">Pending requests</h2>
      <div className="mt-3 space-y-3">
        {loading ? <p className="rounded-2xl border bg-white p-6 text-sm text-muted">Loading registration requests…</p>
          : requests.map((salon) => (
            <article key={salon.id} className="rounded-2xl border bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div><h3 className="font-bold">{salon.name}</h3><p className="mt-1 text-sm text-muted">{salon.ownerName} · {salon.email} · {salon.phone}</p><p className="mt-1 text-sm text-muted">{salon.city} · Submitted {new Date(salon.createdAt).toLocaleDateString("en-PK")}</p></div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => void viewDetails(salon.id)} className="rounded-xl border px-4 py-2 text-sm font-bold">Review profile</button>
                  <button onClick={() => void decide(salon, "approve")} className="rounded-xl bg-green-700 px-4 py-2 text-sm font-bold text-white">Approve</button>
                  <button onClick={() => void decide(salon, "reject")} className="rounded-xl bg-red-700 px-4 py-2 text-sm font-bold text-white">Reject</button>
                </div>
              </div>
              {salon.description && <p className="mt-3 line-clamp-2 text-sm text-muted">{salon.description}</p>}
            </article>
          ))}
        {!loading && requests.length === 0 && <p className="rounded-2xl border bg-white p-6 text-sm text-muted">There are no pending registration requests.</p>}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <button disabled={requestPage <= 1 || loading} onClick={() => setRequestPage((value) => Math.max(1, value - 1))} className="rounded-xl border bg-white px-4 py-2 text-sm disabled:opacity-40">Previous requests</button>
        <span className="text-sm text-muted">Page {requestPage} of {requestPages}</span>
        <button disabled={requestPage >= requestPages || loading} onClick={() => setRequestPage((value) => Math.min(requestPages, value + 1))} className="rounded-xl border bg-white px-4 py-2 text-sm disabled:opacity-40">More requests</button>
      </div>

      <section className="mt-9">
        <h2 className="font-bold">Previous registration decisions</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl border bg-white">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-[#faf9f7]"><tr>{["Salon", "Decision", "Reason", "Reviewed by", "Date"].map((item) => <th key={item} className="p-4">{item}</th>)}</tr></thead>
            <tbody>{decisions.map((decision) => <tr key={decision.id} className="border-t">
              <td className="p-4"><p className="font-bold">{decision.salon.name}</p><p className="text-xs text-muted">{decision.salon.email}</p></td>
              <td className="p-4">{decision.decision}</td><td className="max-w-xs whitespace-pre-wrap p-4">{decision.reason || "—"}</td>
              <td className="p-4">{decision.admin.name}</td><td className="p-4">{new Date(decision.createdAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</td>
            </tr>)}</tbody>
          </table>
          {!decisions.length && <p className="p-5 text-sm text-muted">No decisions have been recorded.</p>}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <button disabled={decisionPage <= 1 || loading} onClick={() => setDecisionPage((value) => Math.max(1, value - 1))} className="rounded-xl border bg-white px-4 py-2 text-sm disabled:opacity-40">Previous decisions</button>
          <span className="text-sm text-muted">Page {decisionPage} of {decisionPages}</span>
          <button disabled={decisionPage >= decisionPages || loading} onClick={() => setDecisionPage((value) => Math.min(decisionPages, value + 1))} className="rounded-xl border bg-white px-4 py-2 text-sm disabled:opacity-40">More decisions</button>
        </div>
      </section>

      {selected && <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="registration-details-heading" className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7">
          <div className="flex items-start justify-between gap-3"><div><p className="eyebrow">Registration profile</p><h2 id="registration-details-heading" className="mt-1 font-display text-3xl">{selected.name}</h2></div><button onClick={() => setSelected(null)} className="rounded-lg border px-3 py-2 text-sm">Close</button></div>
          <dl className="mt-5 grid gap-3 rounded-xl bg-[#f7f5f1] p-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-muted">Owner</dt><dd className="mt-1 font-bold">{selected.ownerName}</dd></div><div><dt className="text-xs text-muted">Business email</dt><dd className="mt-1 break-all">{selected.email}</dd></div>
            <div><dt className="text-xs text-muted">Phone</dt><dd className="mt-1">{selected.phone}</dd></div><div><dt className="text-xs text-muted">Address</dt><dd className="mt-1">{selected.address}, {selected.city}</dd></div>
            <div><dt className="text-xs text-muted">Profile slug</dt><dd className="mt-1">{selected.slug}</dd></div><div><dt className="text-xs text-muted">Status</dt><dd className="mt-1">{selected.status}</dd></div>
          </dl>
          <h3 className="mt-5 text-sm font-bold">Business description</h3><p className="mt-2 whitespace-pre-wrap rounded-xl border p-4 text-sm">{selected.description || "No description provided."}</p>
          {selected.services && <><h3 className="mt-5 text-sm font-bold">Services ({selected.services.length})</h3><div className="mt-2 divide-y rounded-xl border">{selected.services.map((service) => <div key={service.id} className="p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{service.name}</strong><span>PKR {service.price.toLocaleString()} · {service.durationMin} min · {service.active ? "Active" : "Inactive"}</span></div>{service.description && <p className="mt-1 text-muted">{service.description}</p>}{service.variations.map((variation) => <p key={variation.id} className="mt-1 text-xs text-muted">{variation.name}{variation.price !== null ? ` · PKR ${variation.price.toLocaleString()}` : ""}{variation.durationMin !== null ? ` · ${variation.durationMin} min` : ""}</p>)}</div>)}</div>{!selected.services.length && <p className="mt-2 text-sm text-muted">No services listed.</p>}</>}
          {selected.salonAdmins && <><h3 className="mt-5 text-sm font-bold">Salon administrator account(s)</h3><div className="mt-2 space-y-2">{selected.salonAdmins.map((account) => <p key={account.id} className="rounded-xl border p-3 text-sm">{account.name} · {account.email} · {account.active ? "Active" : "Inactive"}</p>)}</div></>}
          {selected.registrationDecisions?.length ? <><h3 className="mt-5 text-sm font-bold">Decision history</h3>{selected.registrationDecisions.map((decision) => <p key={decision.id} className="mt-2 rounded-xl bg-[#f7f5f1] p-3 text-sm">{decision.decision} by {decision.admin.name} · {new Date(decision.createdAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}{decision.reason ? ` · ${decision.reason}` : ""}</p>)}</> : null}
          {selected.status === "PENDING" && <div className="mt-5 flex gap-2"><button onClick={() => void decide(selected, "approve")} className="rounded-xl bg-green-700 px-4 py-2.5 text-sm font-bold text-white">Approve</button><button onClick={() => void decide(selected, "reject")} className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-bold text-white">Reject</button></div>}
        </section>
      </div>}
    </section>
  );
}
