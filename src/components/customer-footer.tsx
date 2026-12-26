import { BrandLogo } from "./brand-logo";

export function CustomerFooter() {
  return (
    <footer className="bg-charcoal text-white">
      <div className="container-shell grid gap-10 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
        <div><BrandLogo inverse /><p className="mt-5 max-w-sm text-sm leading-7 text-white/65">Your Beauty, Your Way. A considered salon experience for modern beauty rituals.</p></div>
        <div><p className="mb-4 font-bold">Explore</p><div className="space-y-3 text-sm text-white/65"><a className="block" href="/services">Services</a><a className="block" href="/booking">Book</a></div></div>
        <div><p className="mb-4 font-bold">Visit</p><p className="text-sm leading-7 text-white/65">Demo salon<br/>Karachi, Pakistan<br/>Asia/Karachi</p></div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">© 2026 Beautique. Frontend demonstration.</div>
    </footer>
  );
}
