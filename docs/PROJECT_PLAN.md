# Beautique — Phase 1 Project Plan

## Scope
Phase 1 establishes the Next.js application, brand system, customer portal, admin experience, and isolated demonstration data. It excludes database, production authentication, Gemini integration, Prisma, and deployment infrastructure.

## Architecture
- Next.js App Router and strict TypeScript
- Tailwind CSS design tokens and reusable React components
- Customer routes in an `(customer)` route group
- Separate `/admin` shell and route sections
- Mock data isolated in `src/data`
- Server Components used for static content; interactive client components for filters and booking flows

## Customer routes
Home, services, staff, booking, manage appointment, and AI assistant.

## Admin routes
Login, overview, appointments, calendar, services, categories, staff, scheduling, customers, revenue, reports, and settings.

## Phase gates
1. Foundation and branding
2. Customer portal
3. Admin console
4. Documentation and verification

## Deferred to later phases
Supabase PostgreSQL, Prisma, Auth.js, Gemini API, Vercel, real availability/pricing, persistence, and external appointment messaging.
