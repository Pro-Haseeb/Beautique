"use client";

import { useEffect, useState } from "react";

type Salon = {
  id: string;
  name: string;
  slug: string;
  address: string;
  city: string;
  phone: string;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
};

export default function SalonDirectoryPage() {
  const [salons, setSalons] = useState<Salon[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch(`/api/public/salons${search ? `?search=${encodeURIComponent(search)}` : ""}`)
      .then((response) => response.json())
      .then((body) => setSalons(body.data ?? []));
  }, [search]);

  return (
    <main className="container-shell py-16">
      <p className="eyebrow">Beautique network</p>
      <h1 className="mt-3 font-display text-5xl">Find a salon</h1>
      <input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search salon, address or city"
        className="mt-8 w-full max-w-xl rounded-full border border-charcoal/15 bg-white px-5 py-4"
      />
      <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {salons.map((salon) => (
          <article key={salon.id} className="overflow-hidden rounded-[2rem] border border-charcoal/10 bg-white shadow-sm">
            {salon.coverImageUrl ? <img src={salon.coverImageUrl} alt="" className="h-48 w-full object-cover" /> : <div className="h-48 bg-rose-soft" />}
            <div className="p-6">
              {salon.logoUrl && <img src={salon.logoUrl} alt="" className="mb-4 h-14 w-14 rounded-full border bg-white object-cover" />}
              <h2 className="font-display text-2xl">{salon.name}</h2>
              <p className="mt-2 text-sm text-muted">{salon.address}, {salon.city}</p>
              <p className="mt-2 text-sm">{salon.phone}</p>
              {salon.description && <p className="mt-3 line-clamp-3 text-sm leading-6 text-charcoal/70">{salon.description}</p>}
              <div className="mt-5 flex gap-3">
                <a href={`/salons/${salon.slug}`} className="rounded-full border px-4 py-2 text-sm font-bold">Explore</a>
                <a href={`/booking?salon=${salon.id}`} className="rounded-full bg-rose px-4 py-2 text-sm font-bold text-white">Book</a>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!search && salons.length > 0 && (
        <p className="mt-8 rounded-2xl bg-rose-soft px-6 py-5 text-center font-display text-xl text-charcoal">
          More salons coming soon...
        </p>
      )}
      {!salons.length && <p className="mt-10 rounded-2xl bg-white p-6 text-muted">No approved salons match this search.</p>}
    </main>
  );
}
