# Beautique

**Beauty Meets Intelligence** — a Phase 1 Next.js frontend for a premium salon booking and management system.

## Stack
- Next.js App Router
- React and strict TypeScript
- Tailwind CSS
- Lucide React
- Recharts
- shadcn/ui-compatible primitives and Radix packages

## Run locally
```powershell
npm install
npm run dev
```

Open `http://localhost:3000`.

## Scripts
- `npm run dev` — development server
- `npm run lint` — ESLint
- `npm run typecheck` — strict TypeScript check
- `npm run build` — production build

## Phase boundaries
Phase 2 uses Supabase PostgreSQL, Prisma, Auth.js, and database-backed customer/admin functionality. OpenRouter AI integration and deployment are deferred. The AI assistant remains a frontend demonstration.

## Initial administrator creation
Set `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` locally, run `npx prisma db seed`, then remove those bootstrap variables after creation. No public administrator registration is provided.
Exact command: `npx prisma db seed`
MongoDB setup: set `MONGODB_URI`, run `npm run db:push`, then `npm run db:seed`.
