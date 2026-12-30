import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SalonServiceList } from "@/components/salon-service-list";
import { defaultSalonWorkingDays } from "@/lib/scheduling";

export const instant = false;

export default async function SalonProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const salon = await prisma.salon.findFirst({
    where: { slug, status: "APPROVED", active: true },
    include: {
      services: { where: { active: true }, include: { variations: { where: { active: true } } }, orderBy: { name: "asc" } },
      settings: true,
    },
  });
  if (!salon) notFound();
  const settings = salon.settings[0];
  const workingDays = settings?.workingDays.length ? settings.workingDays : defaultSalonWorkingDays;
  const weeklyHolidays = settings?.weeklyHolidays ?? [];

  return (
    <main className="container-shell py-16">
      {salon.coverImageUrl ? <img src={salon.coverImageUrl} alt="" className="h-72 w-full rounded-[2rem] object-cover" /> : <div className="h-72 rounded-[2rem] bg-rose-soft" />}
      <div className="-mt-12 px-6">
        {salon.logoUrl && <img src={salon.logoUrl} alt="" className="h-24 w-24 rounded-full border-4 border-white bg-white object-cover" />}
        <h1 className="mt-4 font-display text-5xl">{salon.name}</h1>
        <p className="mt-3 text-muted">{salon.address}, {salon.city}</p>
        {salon.description && <p className="mt-5 max-w-2xl leading-7 text-charcoal/70">{salon.description}</p>}
      </div>
      <section className="mt-8 rounded-2xl border border-charcoal/10 bg-white p-5">
        <h2 className="font-display text-2xl">Opening hours</h2>
        <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].map((weekday) => {
            const closed = !workingDays.includes(weekday) || weeklyHolidays.includes(weekday);
            return <li key={weekday} className="flex justify-between rounded-xl bg-[#faf9f7] px-3 py-2"><span>{weekday}</span><span>{closed ? "Closed" : `${settings?.openTime ?? "11:00"} – ${settings?.closeTime ?? "23:00"}`}</span></li>;
          })}
        </ul>
        <p className="mt-3 text-xs text-muted">Times shown in Asia/Karachi.</p>
      </section>
      <section className="mt-12">
        <h2 className="font-display text-4xl">Services</h2>
        <SalonServiceList salonId={salon.id} services={salon.services.map((service) => ({
          id: service.id,
          name: service.name,
          gender: service.gender,
          serviceCategory: service.serviceCategory,
          description: service.description,
          includedDetails: service.includedDetails,
          imageUrl: service.imageUrl,
          maleImageUrl: service.maleImageUrl,
          isDemo: service.isDemo,
          price: service.price,
          durationMin: service.durationMin,
        }))} />
      </section>
    </main>
  );
}
