import Link from "next/link";
import { Sparkles } from "lucide-react";

export function BrandLogo({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="Beautique home">
      <span className={`grid size-9 place-items-center rounded-full ${inverse ? "bg-white/10 text-white" : "bg-charcoal text-gold"}`}>
        <Sparkles size={17} />
      </span>
      <span className={`font-display text-2xl ${inverse ? "text-white" : "text-charcoal"}`}>Beautique</span>
    </Link>
  );
}
