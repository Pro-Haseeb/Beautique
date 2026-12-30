import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { ComplaintStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getActiveSystemAdmin } from "@/lib/admin-auth";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const statuses = ["NEW", "UNDER_REVIEW", "RESOLVED", "REJECTED"] as const;
const privateHeaders = { headers: { "Cache-Control": "private, no-store" } };
const updateSchema = z.discriminatedUnion("action", [
  z.object({ id: objectIdSchema, action: z.literal("read") }),
  z.object({ id: objectIdSchema, action: z.literal("unread") }),
  z.object({ id: objectIdSchema, action: z.literal("archive") }),
  z.object({ id: objectIdSchema, action: z.literal("unarchive") }),
  z.object({ id: objectIdSchema, action: z.literal("status"), status: z.enum(statuses) }),
  z.object({ id: objectIdSchema, action: z.literal("note"), note: z.string().trim().min(1).max(2000) }),
]);

export async function GET(request: NextRequest) {
  if (!await getActiveSystemAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const unreadCount = await prisma.complaint.count({ where: { archived: false, isRead: false } });
  if (request.nextUrl.searchParams.get("summary") === "true") return NextResponse.json({ unreadCount }, privateHeaders);

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const rawStatus = request.nextUrl.searchParams.get("status");
  const rawFrom = request.nextUrl.searchParams.get("from");
  const rawTo = request.nextUrl.searchParams.get("to");
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || "1") || 1);
  const pageSize = 20;
  if (rawStatus && rawStatus !== "ALL" && !statuses.includes(rawStatus as typeof statuses[number])) {
    return NextResponse.json({ error: "Invalid complaint status" }, { status: 400 });
  }
  if (search && search.length > 200) return NextResponse.json({ error: "Search text is too long" }, { status: 400 });
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  if ((rawFrom && !datePattern.test(rawFrom)) || (rawTo && !datePattern.test(rawTo))) {
    return NextResponse.json({ error: "Dates must use the YYYY-MM-DD format" }, { status: 400 });
  }
  const validCalendarDate = (value: string | null) => {
    if (!value) return true;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };
  if (!validCalendarDate(rawFrom) || !validCalendarDate(rawTo)) {
    return NextResponse.json({ error: "Invalid complaint date filter" }, { status: 400 });
  }
  const from = rawFrom ? new Date(`${rawFrom}T00:00:00.000+05:00`) : null;
  const to = rawTo ? new Date(`${rawTo}T23:59:59.999+05:00`) : null;
  if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) {
    return NextResponse.json({ error: "Invalid complaint date filter" }, { status: 400 });
  }
  if (from && to && from > to) return NextResponse.json({ error: "Start date must be before end date" }, { status: 400 });

  const archived = request.nextUrl.searchParams.get("archived") ?? "false";
  if (!["true", "false", "all"].includes(archived)) {
    return NextResponse.json({ error: "Invalid complaint archive filter" }, { status: 400 });
  }
  const where = {
    ...(archived === "true" ? { archived: true } : archived === "all" ? {} : { archived: false }),
    ...(rawStatus && rawStatus !== "ALL" ? { status: rawStatus as ComplaintStatus } : {}),
    ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
    ...(search ? {
      OR: [
        { name: { contains: search, mode: "insensitive" as const } },
        { email: { contains: search, mode: "insensitive" as const } },
        { subject: { contains: search, mode: "insensitive" as const } },
        { reference: { contains: search, mode: "insensitive" as const } },
      ],
    } : {}),
  };
  const [data, total] = await Promise.all([
    prisma.complaint.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        salon: { select: { id: true, name: true, slug: true } },
        notes: { orderBy: { createdAt: "asc" }, include: { admin: { select: { name: true } } } },
      },
    }),
    prisma.complaint.count({ where }),
  ]);
  return NextResponse.json({ data, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) }, unreadCount }, privateHeaders);
}

export async function PATCH(request: NextRequest) {
  const actor = await getActiveSystemAdmin();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid complaint update" }, { status: 400 });
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid complaint update", details: parsed.error.flatten() }, { status: 400 });
  const existing = await prisma.complaint.findUnique({ where: { id: parsed.data.id }, select: { id: true, status: true, archived: true } });
  if (!existing) return NextResponse.json({ error: "Complaint not found" }, { status: 404 });

  if (parsed.data.action === "archive" && existing.status !== "RESOLVED") {
    return NextResponse.json({ error: "Only resolved complaints can be archived." }, { status: 409 });
  }
  if (parsed.data.action === "status" && existing.archived) {
    return NextResponse.json({ error: "Unarchive this complaint before changing its status." }, { status: 409 });
  }
  let auditAction = `COMPLAINT_${parsed.data.action.toUpperCase()}`;
  if (parsed.data.action === "note") {
    await prisma.$transaction([
      prisma.adminComplaintNote.create({ data: { complaintId: parsed.data.id, adminId: actor.id, body: parsed.data.note } }),
      prisma.auditLog.create({ data: { actor: actor.id, action: "COMPLAINT_NOTE_ADDED", entity: "complaint", entityId: parsed.data.id } }),
    ]);
  } else {
    let data: Prisma.ComplaintUpdateInput;
    if (parsed.data.action === "read") data = { isRead: true };
    else if (parsed.data.action === "unread") data = { isRead: false };
    else if (parsed.data.action === "archive") data = { archived: true };
    else if (parsed.data.action === "unarchive") data = { archived: false };
    else {
      data = { status: parsed.data.status };
      auditAction = `COMPLAINT_STATUS_${parsed.data.status}`;
    }
    await prisma.$transaction([
      prisma.complaint.update({ where: { id: parsed.data.id }, data }),
      prisma.auditLog.create({ data: { actor: actor.id, action: auditAction, entity: "complaint", entityId: parsed.data.id } }),
    ]);
  }
  const complaint = await prisma.complaint.findUnique({
    where: { id: parsed.data.id },
    include: { salon: { select: { id: true, name: true, slug: true } }, notes: { orderBy: { createdAt: "asc" }, include: { admin: { select: { name: true } } } } },
  });
  return NextResponse.json({ data: complaint }, privateHeaders);
}
