# Architecture

Beautique uses Next.js App Router for customer/admin UI, route handlers, and server-side domain operations. Prisma is the only application database access layer; Supabase is used exclusively as PostgreSQL.

- `src/app/api` — HTTP route handlers
- `src/auth.ts` — Auth.js configuration
- `src/lib/prisma.ts` — server-only Prisma client
- `prisma/schema.prisma` — relational schema
- `prisma/migrations` — migration history
- `prisma/seed.ts` — clearly identified demonstration salon data

Browser clients call Next.js route handlers. Secrets remain in server environment variables. OpenRouter is prepared only as an environment placeholder and is not integrated in this phase.
