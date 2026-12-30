"use client";

import { startTransition, useEffect, useState } from "react";
import { Camera, Mail, MapPin, Phone, Play, Users } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "./brand-logo";

type Salon = { name: string; tagline: string; phone: string; email: string; address: string; whatsapp: string; instagram: string; facebook: string; youtube: string };
type Platform = { platformName: string; tagline: string; contactEmail: string | null; contactNumber: string | null; salonRegistrationsEnabled: boolean };

export function CustomerFooter() {
  const [salon, setSalon] = useState<Salon | null>(null);
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [currentYear, setCurrentYear] = useState<number | null>(null);
  useEffect(() => { fetch("/api/public/salon").then((response) => response.json()).then((body) => setSalon(body.data)).catch(() => setSalon(null)); }, []);
  useEffect(() => { fetch("/api/public/platform").then((response) => response.json()).then((body) => setPlatform(body.data)).catch(() => setPlatform(null)); }, []);
  useEffect(() => {
    startTransition(() => {
      setCurrentYear(new Date().getFullYear());
    });
  }, []);
  return (
    <footer className="bg-charcoal text-white">
      <div className="container-shell grid gap-10 py-14 md:grid-cols-[1.5fr_.75fr_1fr]">
        <div>
          <BrandLogo inverse />
          <p className="mt-5 max-w-sm text-sm leading-7 text-white/65">{platform?.tagline ?? salon?.tagline ?? "Your Beauty, Your Way"}</p>
          <div className="mt-6 flex gap-3">
            <a href={salon?.instagram || "https://instagram.com"} target="_blank" rel="noreferrer" aria-label="Instagram" title={salon?.instagram ? "Instagram" : "Instagram (configure Beautique account in Settings)"} className="grid size-10 place-items-center rounded-full border border-white/15 text-white/75 hover:border-gold hover:text-gold">
              <Camera size={18} />
            </a>
            <a href={salon?.facebook || "https://facebook.com"} target="_blank" rel="noreferrer" aria-label="Facebook" title={salon?.facebook ? "Facebook" : "Facebook (configure Beautique account in Settings)"} className="grid size-10 place-items-center rounded-full border border-white/15 text-white/75 hover:border-gold hover:text-gold">
              <Users size={18} />
            </a>
            <a href={salon?.youtube || "https://youtube.com"} target="_blank" rel="noreferrer" aria-label="YouTube" title={salon?.youtube ? "YouTube" : "YouTube (configure Beautique account in Settings)"} className="grid size-10 place-items-center rounded-full border border-white/15 text-white/75 hover:border-gold hover:text-gold">
              <Play size={18} />
            </a>
          </div>
        </div>
        <div>
          <p className="mb-5 font-bold">Explore</p>
          <div className="space-y-3 text-sm text-white/65">
            <Link href="/" className="block hover:text-gold">Home</Link>
            <Link href="/salons" className="block hover:text-gold">Salon Directory</Link>
            <Link href="/manage" className="block hover:text-gold">My Appointments</Link>
            <Link href="/contact" className="block hover:text-gold">Contact Us</Link>
            {platform?.salonRegistrationsEnabled !== false && <Link href="/register" className="block hover:text-gold">Register Your Salon</Link>}
            <Link href="/salon/login" className="block hover:text-gold">Salon Login</Link>
            <Link href="/terms" className="block hover:text-gold">Terms and conditions</Link>
            <Link href="/privacy" className="block hover:text-gold">Privacy policy</Link>
            <Link href="/admin/login" className="inline-flex rounded-full border border-gold/60 px-4 py-2 font-semibold text-gold hover:bg-gold hover:text-charcoal">System Admin Login</Link>
          </div>
        </div>
        <div>
          <p className="mb-5 font-bold">Contact {platform?.platformName ?? "Beautique"}</p>
          <div className="space-y-4 text-sm leading-6 text-white/65">
            <p className="flex gap-3"><MapPin size={17} className="mt-1 shrink-0 text-gold" />{salon?.address || "Address is set in salon settings"}</p>
            {(platform?.contactNumber || salon?.phone) && <a href={`tel:${platform?.contactNumber || salon?.phone}`} className="flex gap-3 hover:text-gold"><Phone size={17} className="mt-1 shrink-0 text-gold" />{platform?.contactNumber || salon?.phone}</a>}
            {(platform?.contactEmail || salon?.email) && <a href={`mailto:${platform?.contactEmail || salon?.email}`} className="flex gap-3 hover:text-gold"><Mail size={17} className="mt-1 shrink-0 text-gold" />{platform?.contactEmail || salon?.email}</a>}
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-shell flex flex-col gap-2 py-5 text-center text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between sm:text-left">
          <p>{currentYear ? `© ${currentYear} ` : "© "}{platform?.platformName ?? "Beautique"} — All rights reserved.</p>
          <p>Asia/Karachi</p>
        </div>
      </div>
    </footer>
  );
}
