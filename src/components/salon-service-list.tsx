"use client";

import { useState } from "react";
import {
  categoriesForServices,
  serviceCategoryLabel,
  serviceImagesForAudience,
  servicesForAudience,
  type SalonServiceAudience,
} from "@/lib/service-categories";

type Service = {
  id: string;
  name: string;
  gender: string;
  serviceCategory: string | null;
  description: string | null;
  includedDetails: string[];
  imageUrl: string | null;
  maleImageUrl: string | null;
  isDemo: boolean;
  price: number;
  durationMin: number;
};

export function SalonServiceList({ salonId, services }: { salonId: string; services: Service[] }) {
  const [filter, setFilter] = useState<SalonServiceAudience>("ALL");
  const [categoryFilter, setCategoryFilter] = useState("");
  const genderMatched = servicesForAudience(services, filter);
  const availableCategories = categoriesForServices(genderMatched);
  const visible = genderMatched.filter((service) => !categoryFilter || service.serviceCategory === categoryFilter);

  return (
    <>
      <div className="mt-6 flex flex-wrap gap-2">
        {([["ALL", "All"], ["HIM", "For Him"], ["HER", "For Her"]] as const).map(([value, label]) => (
          <button key={value} type="button" onClick={() => { setFilter(value); setCategoryFilter(""); }} className={`rounded-full px-5 py-2 text-sm font-bold ${filter === value ? "bg-charcoal text-white" : "border border-charcoal/15 bg-white"}`}>{label}</button>
        ))}
      </div>
      {!!availableCategories.length && <label className="mt-4 block max-w-sm text-sm font-bold">Service category
        <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="mt-2 w-full rounded-xl border border-charcoal/15 bg-white p-3">
          <option value="">All available categories</option>
          {availableCategories.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
        </select>
      </label>}
      <div className="mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((service) => {
          const imageUrls = serviceImagesForAudience(service, filter);
          return (
            <article key={service.id} className="overflow-hidden rounded-3xl border border-charcoal/10 bg-white">
              {imageUrls.length ? <div className="flex h-52 overflow-hidden">{imageUrls.map((imageUrl, index) => <img key={imageUrl} src={imageUrl} alt={`${service.name}${service.gender === "UNISEX" ? ` — ${filter === "HER" || (filter === "ALL" && index === 0) ? "female" : "male"} client` : ""}`} className={`${imageUrls.length > 1 ? "w-1/2" : "w-full"} h-52 object-cover`} />)}</div> : <div className="grid h-52 place-items-center bg-rose-soft font-display text-3xl text-rose">Beautique</div>}
              <div className="p-6">
                <p className="text-xs font-bold uppercase text-gold">{serviceCategoryLabel(service.serviceCategory) ?? "Category not set"} · {service.gender}</p>
                <h3 className="mt-2 text-xl font-bold">{service.name}</h3>
                {!!service.includedDetails?.length && <ul className="mt-3 space-y-1 text-sm text-muted">{service.includedDetails.map((detail) => <li key={detail}>• {detail}</li>)}</ul>}
                {service.description && <p className="mt-3 line-clamp-4 text-sm leading-6 text-charcoal/70">{service.description}</p>}
                <p className="mt-4 font-bold">PKR {service.price.toLocaleString("en-PK")} · {service.durationMin} min</p>
                {service.isDemo && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-950">Demonstration service: price and details await salon-owner approval. Images are illustrative stock, not photos of this salon.</p>}
                <a href={`/booking?salon=${salonId}&service=${service.id}`} className="mt-5 inline-block rounded-full bg-rose px-5 py-2 text-sm font-bold text-white">Book Now</a>
              </div>
            </article>
          );
        })}
      </div>
      {!visible.length && <p className="mt-8 rounded-2xl border bg-white p-6 text-muted">No active services match this filter.</p>}
    </>
  );
}
