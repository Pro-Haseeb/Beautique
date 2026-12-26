"use client";
import { useEffect, useState } from "react";

export default function AboutPage() {
  const [description, setDescription] = useState("");
  useEffect(() => { fetch("/api/public/salon").then((response) => response.json()).then((body) => setDescription(body.data?.description ?? "")).catch(() => setDescription("Salon information is temporarily unavailable.")); }, []);
  return <div className="container-shell py-16"><p className="eyebrow">About us</p><h1 className="font-display mt-3 text-5xl">Beautique</h1><p className="mt-6 max-w-2xl text-lg leading-8 text-muted">{description}</p><p className="mt-6 max-w-2xl leading-8">Appointments are saved in the salon database. A qualified team member is assigned automatically, and the same availability rules apply when an administrator creates or moves a booking.</p></div>;
}
