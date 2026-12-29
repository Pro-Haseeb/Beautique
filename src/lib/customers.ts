import { randomBytes } from "crypto";
import type { Prisma } from "@prisma/client";
import { normalizePkPhone, phoneLookupValues, samePersonName } from "@/lib/phone";

/**
 * Family members may share a phone number. A booking matches an existing
 * customer only when the normalized phone and the normalized full name both
 * match. A public booking never replaces another person's name, email, or notes.
 */
export async function resolveBookingCustomer(
  tx: Prisma.TransactionClient,
  input: { name: string; phone: string; email?: string | null; salonId?: string },
) {
  const phone = normalizePkPhone(input.phone);
  if (!phone) throw new Error("INVALID_PHONE");
  const matches = await tx.customer.findMany({
    where: { phone: { in: phoneLookupValues(input.phone) }, archived: false, ...(input.salonId ? { salonId: input.salonId } : {}) },
  });
  const existing = matches.find((customer) => samePersonName(customer.name, input.name));
  if (existing) {
    const data: Prisma.CustomerUpdateInput = {};
    if (existing.phone !== phone) data.phone = phone;
    if (!existing.email && input.email) data.email = input.email;
    if (Object.keys(data).length) return tx.customer.update({ where: { id: existing.id }, data });
    return existing;
  }
  return tx.customer.create({
    data: {
      salonId: input.salonId,
      publicCode: `CUS-${randomBytes(4).toString("hex").toUpperCase()}`,
      name: input.name.trim().replace(/\s+/g, " "),
      phone,
      email: input.email || null,
      tags: [],
    },
  });
}
