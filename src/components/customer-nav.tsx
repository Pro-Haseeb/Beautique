"use client";

import { Menu, X } from "lucide-react";
import { useState } from "react";
import { BrandLogo } from "./brand-logo";

const links = [["Home", "/"], ["Services", "/services"], ["AI Assistant", "/assistant"]];

export function CustomerNav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-charcoal/8 bg-ivory/95 backdrop-blur">
      <div className="container-shell flex h-18 items-center justify-between">
        <BrandLogo />
        <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
          {links.map(([label, href]) => <a key={href} href={href} className="text-sm font-semibold hover:text-rose">{label}</a>)}
          <a href="/booking" className="rounded-full bg-charcoal px-5 py-3 text-sm font-bold text-white">Book appointment</a>
        </nav>
        <button className="focus-ring md:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X /> : <Menu />}</button>
      </div>
      {open && <nav className="border-t border-charcoal/10 px-5 py-5 md:hidden">{links.map(([label, href]) => <a key={href} href={href} className="block py-3 font-semibold">{label}</a>)}</nav>}
    </header>
  );
}
