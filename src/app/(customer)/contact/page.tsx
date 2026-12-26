"use client";
import { useEffect, useState } from "react";

type Salon = { phone?: string; whatsapp?: string; email?: string; address?: string; instagram?: string; facebook?: string };

export default function ContactPage() {
  const [salon, setSalon] = useState<Salon>({});
  useEffect(() => { fetch("/api/public/salon").then((response) => response.json()).then((body) => setSalon(body.data ?? {})).catch(() => setSalon({})); }, []);
  const whatsapp = (salon.whatsapp || "").replace(/[^\d]/g, "");
  return <div className="container-shell py-16"><p className="eyebrow">Contact us</p><h1 className="font-display mt-3 text-5xl">Visit Beautique</h1><div className="mt-8 max-w-xl space-y-3 rounded-3xl bg-white p-8 shadow-sm"><p>{salon.address || "Address is configured in salon settings."}</p><p>{salon.phone}</p><p>{salon.email}</p>{whatsapp && <a className="inline-block font-bold text-rose" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">WhatsApp chat</a>}{salon.instagram && <p>Instagram: {salon.instagram}</p>}{salon.facebook && <p>Facebook: {salon.facebook}</p>}<p className="text-sm text-muted">WhatsApp opens a manual chat. Beautique does not send automated WhatsApp messages.</p></div></div>;
}
