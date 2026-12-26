# Development Log

## Decisions
- Selected Next.js App Router with strict TypeScript and the npm toolchain.
- Used a warm ivory, cream, rose, champagne gold, and charcoal design system.
- Kept demonstration records in `src/data/mock.ts` so backend replacement remains localized.
- Used route groups/layouts to keep customer and admin navigation separate.
- Used Recharts for the admin overview chart and Lucide for interface icons.
- Marked backend-dependent features explicitly as demonstrations.

## Phase 1 status
- Initial project structure, branding, customer and admin layouts, portal routes, admin routes, and documentation implemented.
- ESLint completed with no errors and three image optimization warnings.
- Strict `tsc --noEmit` completed successfully.
- Production build completed successfully; dynamic admin sections use partial prerendering.
- Development server route smoke tests passed for `/`, `/services`, `/staff`, `/booking`, `/manage`, `/assistant`, `/admin`, `/admin/login`, `/admin/appointment-management`, and `/admin/revenue-management`, with HTTP 200 responses.
- Desktop/mobile layout visual review was not executed through browser automation in this environment.

## Phase 2 progress
- MongoDB Atlas connectivity, Prisma db push, seed, and live services/staff API counts were verified.
- Supabase PostgreSQL connectivity was verified through Prisma.
- Prisma 6.19.0, Auth.js 5 beta, bcryptjs, Zod, and tsx were installed.
- A normalized Phase 2 schema and migrations were applied; the existing `demo` table was preserved and baselined.
- Database overlap protection was applied via an advisory-lock trigger.
- Live services/staff APIs and database-backed appointment creation were implemented.
- Customer services, staff, and booking UI were connected to database APIs.
- Auth.js credential authentication and admin route protection were implemented.
- Concurrent booking test returned one 201 and one 409.
- Full admin CRUD/statistics, cancellation/rescheduling APIs, schedules, and an availability endpoint remain unfinished.
