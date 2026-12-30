"use client";
import { useEffect, useState } from "react";

export default function AboutPage() {
  const [platform, setPlatform] = useState({ platformName: "Beautique", description: "" });
  useEffect(() => { fetch("/api/public/platform").then((response) => response.json()).then((body) => setPlatform(body.data ?? { platformName: "Beautique", description: "" })).catch(() => setPlatform({ platformName: "Beautique", description: "Platform information is temporarily unavailable." })); }, []);
  return <div className="container-shell py-16"><p className="eyebrow">About us</p><h1 className="font-display mt-3 text-5xl">{platform.platformName}</h1><p className="mt-6 max-w-2xl text-lg leading-8 text-muted">{platform.description}</p><p className="mt-6 max-w-2xl leading-8">Appointments are saved in the salon database. A qualified team member is assigned automatically, and the same availability rules apply when an administrator creates or moves a booking.</p></div>;
}
