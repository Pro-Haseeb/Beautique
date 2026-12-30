/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useState } from "react";

type Account = {
  id: string;
  salonId: string;
  name: string;
  email: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  salon: { id: string; name: string; slug: string; status: string; active: boolean; archived: boolean };
};

export default function SalonAccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [resetLink, setResetLink] = useState<{ url: string; expiresAt: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), status });
    if (search.trim()) params.set("search", search.trim());
    try {
      const response = await fetch(`/api/admin/salon-accounts?${params}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to load salon accounts.");
      setAccounts(body.data);
      setPages(Math.max(1, body.pagination.pages));
      setTotal(body.pagination.total);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load salon accounts.");
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => { void load(); }, [load]);

  async function act(account: Account, action: "activate" | "deactivate" | "initiate-reset") {
    if (action !== "initiate-reset" && !window.confirm(`${action === "activate" ? "Activate" : "Deactivate"} ${account.name}'s account?`)) return;
    if (action === "initiate-reset" && !window.confirm(`Create a one-time password reset link for ${account.email}?`)) return;
    setError("");
    setResetLink(null);
    try {
      const response = await fetch("/api/admin/salon-accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: account.id, action }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to complete account action.");
      if (action === "initiate-reset") setResetLink(body.data);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to complete account action.");
    }
  }

  return (
    <section>
      <p className="eyebrow">Account administration</p>
      <h1 className="mt-2 font-display text-4xl">Salon accounts</h1>
      <p className="mt-2 text-sm text-muted">Account passwords and password hashes are never displayed.</p>
      <div className="mt-6 grid gap-3 rounded-2xl border bg-white p-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <label><span className="mb-1 block text-xs font-bold">Search name, email or salon</span><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className="w-full rounded-xl border px-4 py-2.5" placeholder="Search accounts" /></label>
        <label><span className="mb-1 block text-xs font-bold">Account status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="w-full rounded-xl border px-4 py-2.5"><option value="ALL">All accounts</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></label>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {resetLink && <section className="mt-4 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm">
        <h2 className="font-bold text-green-900">One-time reset link created</h2>
        <p className="mt-1 text-green-900">Share this link securely with the account owner. It expires {new Date(resetLink.expiresAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}. It has not been emailed.</p>
        <div className="mt-3 flex flex-wrap gap-2"><input readOnly value={resetLink.url} className="min-w-0 flex-1 rounded-xl border bg-white px-3 py-2" /><button onClick={() => navigator.clipboard.writeText(resetLink.url).catch(() => setError("Could not copy the reset link. Copy it manually."))} className="rounded-xl border bg-white px-3 py-2 font-bold">Copy link</button><a href={resetLink.url} className="rounded-xl border bg-white px-3 py-2 font-bold">Open link</a></div>
      </section>}
      <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm text-muted"><span>{total} account(s)</span><span>Page {page} of {pages}</span></div>
      <div className="mt-3 overflow-x-auto rounded-2xl border bg-white">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-[#faf9f7]"><tr>{["Administrator", "Email", "Associated salon", "Salon status", "Account", "Created", "Actions"].map((item) => <th key={item} className="p-4">{item}</th>)}</tr></thead>
          <tbody>{loading ? <tr><td colSpan={7} className="p-6 text-muted">Loading accounts…</td></tr> : accounts.map((account) => {
            const salonEnabled = account.salon.active && !account.salon.archived && account.salon.status === "APPROVED";
            return <tr key={account.id} className="border-t">
              <td className="p-4 font-bold">{account.name}</td><td className="p-4">{account.email}</td><td className="p-4">{account.salon.name}</td>
              <td className="p-4">{account.salon.archived ? "Archived" : account.salon.status}</td>
              <td className="p-4">{account.active ? salonEnabled ? "Active" : "Blocked by salon status" : "Inactive"}</td>
              <td className="p-4">{new Date(account.createdAt).toLocaleDateString("en-PK")}</td>
              <td className="space-x-3 whitespace-nowrap p-4">
                {account.active
                  ? <button onClick={() => void act(account, "deactivate")} className="text-red-700">Deactivate</button>
                  : <button disabled={!salonEnabled} onClick={() => void act(account, "activate")} className="font-bold text-green-700 disabled:opacity-40">Activate</button>}
                <button onClick={() => void act(account, "initiate-reset")} className="font-bold text-blue-800">Reset password</button>
              </td>
            </tr>;
          })}</tbody>
        </table>
        {!loading && accounts.length === 0 && <p className="p-6 text-sm text-muted">No salon accounts match these filters.</p>}
      </div>
      <div className="mt-4 flex justify-between">
        <button disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-xl border bg-white px-4 py-2 text-sm disabled:opacity-40">Previous</button>
        <button disabled={page >= pages || loading} onClick={() => setPage((value) => Math.min(pages, value + 1))} className="rounded-xl border bg-white px-4 py-2 text-sm disabled:opacity-40">Next</button>
      </div>
    </section>
  );
}
