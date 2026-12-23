# Dillard Mill - Pine Valley Airbnb Website

A modern Next.js website for Pine Valley Airbnb vacation rentals near Dillard Mill State Historic Site in Missouri.

## Tech Stack

- **Next.js 16.1** - React framework with App Router
- **React 19** - UI library
- **TypeScript 5** - Type safety
- **Tailwind CSS v4** - Styling
- **Supabase** - Postgres for stays, prices, bookings and calendars (schema in `db/migrations/`, apply with `npm run db:migrate`); edited in `/admin`
- **Square** - Card holds and payments
- **Resend** - Booking email; owner mail stays on Google Workspace
- **Framer Motion** - Animations
- **Vercel (Pro)** - Hosting

## Project Status

The guest site on app.dillardmill.com opens with the watercolor property map. The primary domain and store still use Squarespace.

- [Watercolor guest pages, tours, sources and editing instructions](docs/watercolor/README.md)

- How booking, calendars, admin and setup work: [`docs/BOOKING-ENGINE.md`](docs/BOOKING-ENGINE.md)
- Previous guest experience and integration history in [`docs/GUEST-EXPERIENCE.md`](docs/GUEST-EXPERIENCE.md)
- Decisions and launch status: [`docs/MIGRATION-AUDIT.md`](docs/MIGRATION-AUDIT.md)

Illustrated pages and media live in `src/lib/watercolor/` and `public/watercolor/`. The booking engine uses `src/lib/content/`, `public/images/`, and business data managed in `/admin`.

## Getting Started

### Prerequisites

- Node.js 20+ installed
- A Supabase project (Postgres)
- A Square account (sandbox for testing)

### Installation

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:

Copy `.env.example` to `.env.local` and fill in your credentials.

3. Run the development server:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the site.

## Database Setup

1. Create a Supabase project and put its transaction pooler address in `DATABASE_URL`
2. Run `npm run db:migrate` (idempotent; applies `db/migrations/*.sql`)

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Run ESLint
- `npm run typecheck` - TypeScript check
- `npm test` - Unit and booking-lifecycle tests (Vitest + PGlite)
- `npm run db:migrate` - Apply database migrations to `DATABASE_URL`

## License

Private project for Pine Valley Airbnb.
