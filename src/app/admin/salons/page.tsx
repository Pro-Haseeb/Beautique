/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";

type Salon = {
  id: string;
  name: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  createdAt: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
};

export default function SystemSalonManagementPage() {
  const [salons, setSalons] = useState<Salon[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (status) params.set("status", status);
    const response = await fetch(`/api/admin/salons?${params}`);
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Unable to load salons");
    setSalons(body.data ?? []);
  }

  useEffect(() => {
    load().catch((reason) => setError(reason.message));
  }, [search, status]);

  async function action(salon: Salon, nextAction: "approve" | "reject" | "suspend" | "reactivate") {
    const reason = nextAction === "approve" || nextAction === "reactivate" ? undefined : window.prompt(`Reason for ${nextAction}:`) || "";
    if ((nextAction === "reject" || nextAction === "suspend") && !reason) return;
    if (!window.confirm(`Confirm ${nextAction} for ${salon.name}?`)) return;
    const response = await fetch("/api/admin/salons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: salon.id, action: nextAction, reason }),
    });
    const body = await response.json();
    if (!response.ok) setError(body.error || "Action failed");
    else await load();
  }

  return (
    <main>
      <p className="eyebrow">Platform</p>
      <h1 className="mt-2 font-display text-4xl">Salon Management</h1>
      <div className="mt-6 flex flex-wrap gap-3">
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search salons" className="rounded-xl border px-4 py-3" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border px-4 py-3">
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
      <div className="mt-6 overflow-x-auto rounded-2xl border bg-white">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-[#faf9f7]"><tr>{["Salon","Owner","Email","Phone","City","Registered","Status","Actions"].map((label) => <th key={label} className="p-4">{label}</th>)}</tr></thead>
          <tbody>{salons.map((salon) => (
            <tr key={salon.id} className="border-t">
              <td className="p-4 font-bold">{salon.name}</td><td className="p-4">{salon.ownerName}</td><td className="p-4">{salon.email}</td><td className="p-4">{salon.phone}</td><td className="p-4">{salon.city}</td><td className="p-4">{new Date(salon.createdAt).toLocaleDateString("en-PK")}</td><td className="p-4">{salon.status}</td>
              <td className="p-4">
                {salon.status === "PENDING" && <button onClick={() => action(salon, "approve")} className="mr-3 font-bold text-green-700">Approve</button>}
                {salon.status === "PENDING" && <button onClick={() => action(salon, "reject")} className="mr-3 text-red-700">Reject</button>}
                {salon.status === "APPROVED" && <button onClick={() => action(salon, "suspend")} className="text-red-700">Suspend</button>}
                {salon.status === "SUSPENDED" && <button onClick={() => action(salon, "reactivate")} className="text-green-700">Reactivate</button>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </main>
  );
}
