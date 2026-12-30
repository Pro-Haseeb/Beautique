"use client";

import { useEffect, useState } from "react";

export function PlatformPolicyPage({ kind }: { kind: "termsAndConditions" | "privacyPolicy" }) {
  const [platformName, setPlatformName] = useState("Beautique");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/public/platform")
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Unable to load platform information.");
        setPlatformName(body.data.platformName || "Beautique");
        setContent(body.data[kind] || "");
      })
      .catch((reason) => setError(reason instanceof Error ? reason.message : "Unable to load platform information."))
      .finally(() => setLoading(false));
  }, [kind]);

  return (
    <main className="container-shell min-h-[50vh] py-14">
      <p className="eyebrow">{platformName}</p>
      <h1 className="mt-2 font-display text-4xl">{kind === "termsAndConditions" ? "Terms and conditions" : "Privacy policy"}</h1>
      {loading ? <p className="mt-6 text-sm text-muted">Loading…</p>
        : error ? <p role="alert" className="mt-6 text-sm text-red-700">{error}</p>
          : content ? <div className="mt-6 whitespace-pre-wrap rounded-2xl border border-charcoal/10 bg-white p-5 text-sm leading-7 sm:p-8">{content}</div>
            : <p className="mt-6 rounded-2xl border border-charcoal/10 bg-white p-5 text-sm text-muted sm:p-8">This information has not been published yet.</p>}
    </main>
  );
}
