"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

export function BrandLogo({ inverse = false }: { inverse?: boolean }) {
  const [platform, setPlatform] = useState({ platformName: "Beautique", logoUrl: "" });
  useEffect(() => {
    fetch("/api/public/platform")
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load platform branding.");
        const body = await response.json();
        setPlatform({
          platformName: typeof body.data?.platformName === "string" ? body.data.platformName : "Beautique",
          logoUrl: typeof body.data?.logoUrl === "string" ? body.data.logoUrl : "",
        });
      })
      .catch(() => setPlatform({ platformName: "Beautique", logoUrl: "" }));
  }, []);
  return (
    <Link href="/" className="flex items-center gap-2" aria-label={`${platform.platformName} home`}>
      <span className={`grid size-9 place-items-center rounded-full ${inverse ? "bg-white/10 text-white" : "bg-charcoal text-gold"}`}>
        {platform.logoUrl ? <Image src={platform.logoUrl} alt="" width={36} height={36} unoptimized className="size-9 rounded-full object-contain" /> : <Sparkles size={17} />}
      </span>
      <span className={`font-display text-2xl ${inverse ? "text-white" : "text-charcoal"}`}>{platform.platformName}</span>
    </Link>
  );
}
