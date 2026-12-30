import { Suspense } from "react";
import SalonAccountPasswordResetForm from "./reset-password-form";

async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <SalonAccountPasswordResetForm token={token ?? ""} />;
}

export default function SalonAccountPasswordResetPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  return <Suspense fallback={<main className="grid min-h-[70vh] place-items-center text-sm text-muted">Loading password reset…</main>}><ResetPage searchParams={searchParams} /></Suspense>;
}
