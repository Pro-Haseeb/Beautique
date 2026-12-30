"use client";

import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandLogo } from "./brand-logo";

const links = [
  ["Home", "/"],
  ["Salons", "/salons"],
  ["My Appointments", "/manage"],
  ["Contact Us", "/contact"],
];

export function CustomerNav() {
  const [open, setOpen] = useState(false);
  const [registrationsEnabled, setRegistrationsEnabled] = useState(true);
  const pathname = usePathname();
  const isActive = (href: string) => href === "/" ? pathname === "/" : pathname.startsWith(href);
  useEffect(() => {
    fetch("/api/public/platform")
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load platform settings.");
        const body = await response.json();
        setRegistrationsEnabled(body.data?.salonRegistrationsEnabled !== false);
      })
      .catch(() => setRegistrationsEnabled(true));
  }, []);
  return (
    <header className="sticky top-0 z-40 border-b border-charcoal/8 bg-ivory/95 backdrop-blur">
      <div className="container-shell flex h-18 items-center justify-between gap-4">
        <BrandLogo />
        <nav className="hidden items-center gap-5 lg:flex" aria-label="Main navigation">
          {links.map(([label, href]) => (
            <a key={href} href={href} className={`nav-link ${isActive(href) ? "nav-link-active" : ""}`}>
              {label}
            </a>
          ))}
          <Link href="/salon/login" className="rounded-full border border-charcoal/20 px-4 py-2.5 text-sm font-bold hover:border-charcoal hover:bg-charcoal hover:text-white">
            Salon Login
          </Link>
          {registrationsEnabled && <Link href="/register" className="rounded-full bg-rose px-4 py-2.5 text-sm font-bold text-white">
            Register Salon
          </Link>}
        </nav>
        <button className="focus-ring lg:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X /> : <Menu />}</button>
      </div>
      {open && <nav className="border-t border-charcoal/10 px-5 py-5 lg:hidden" aria-label="Mobile navigation">{links.map(([label, href]) => <a key={href} href={href} className={`block py-3 font-semibold ${isActive(href) ? "text-rose" : ""}`}>{label}</a>)}<Link href="/salon/login" className="mt-3 block rounded-full border border-charcoal/20 px-5 py-3 text-center font-bold">Salon Login</Link>{registrationsEnabled && <Link href="/register" className="mt-3 block rounded-full bg-rose px-5 py-3 text-center font-bold text-white">Register Salon</Link>}</nav>}
    </header>
  );
}
