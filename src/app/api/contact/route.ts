import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clientKey, consumeRateLimit } from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(5000),
  salonId: z.string().regex(/^[a-f\d]{24}$/i).optional().or(z.literal("")),
  bookingReference: z.string().trim().max(40).optional().or(z.literal("")),
  website: z.string().max(200).optional(),
});

export async function POST(request: NextRequest) {
  if (!await consumeRateLimit(clientKey(request, "contact-message"), 5, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many messages. Please try again later." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid contact form submission." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Please check the contact form fields and try again." }, { status: 400 });
  if (parsed.data.website?.trim()) return NextResponse.json({ error: "Contact form submission rejected." }, { status: 400 });

  const email = parsed.data.email.toLowerCase();
  const emailKey = `contact-email:${createHash("sha256").update(email).digest("hex")}`;
  if (!await consumeRateLimit(emailKey, 3, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many messages for this email address. Please try again later." }, { status: 429 });
  }

  let salonId: string | null = parsed.data.salonId || null;
  if (salonId) {
    const salon = await prisma.salon.findUnique({ where: { id: salonId }, select: { id: true } });
    if (!salon) return NextResponse.json({ error: "Selected salon was not found." }, { status: 400 });
  }
  if (parsed.data.bookingReference) {
    const appointment = await prisma.appointment.findUnique({
      where: { reference: parsed.data.bookingReference },
      select: { salonId: true },
    });
    if (!appointment) return NextResponse.json({ error: "Booking reference could not be found." }, { status: 400 });
    if (salonId && appointment.salonId && salonId !== appointment.salonId) {
      return NextResponse.json({ error: "Booking reference does not match the selected salon." }, { status: 400 });
    }
    if (appointment.salonId && !salonId) salonId = appointment.salonId;
  }

  const complaint = await prisma.complaint.create({
    data: {
      reference: `BQ-${randomBytes(12).toString("hex").toUpperCase()}`,
      name: parsed.data.name,
      email,
      phone: parsed.data.phone || null,
      subject: parsed.data.subject,
      message: parsed.data.message,
      salonId,
      bookingReference: parsed.data.bookingReference || null,
    },
    select: { reference: true, createdAt: true },
  });
  return NextResponse.json({ data: complaint }, { status: 201 });
}
