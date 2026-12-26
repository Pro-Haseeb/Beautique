# Database Schema

The migration creates normalized entities for administrators, customers, staff, categories, services, expertise assignments, schedules, breaks, leaves, appointments, appointment services, status history, settings, business hours, and login attempts.

Beautique uses MongoDB through Prisma. Monetary values are stored as integer PKR amounts because the installed Prisma MongoDB connector does not support Prisma `Decimal` fields. Appointment timestamps are MongoDB `Date` values and application behavior is designed for `Asia/Karachi`.

The overlap guard uses a transaction-level advisory lock by staff and rejects active overlapping intervals in a BEFORE INSERT/UPDATE trigger. Cancelled/non-active appointments do not participate.

The existing Supabase `demo` table was baselined and preserved. It was not removed or modified by Phase 2 migrations.
