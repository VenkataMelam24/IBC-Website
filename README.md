# IBC — Indian Biryani Company Website

Public restaurant site + admin CRM for Indian Biryani Company (Berlin). Built with Next.js (App Router), Tailwind CSS, and Supabase.

## Tech stack

- **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript**
- **Tailwind CSS v4** for styling, **Framer Motion** for animation
- **Supabase** — database for enquiries, orders, invoices, menu prices
- **Nodemailer** — transactional emails (catering enquiries, quotes, invoices)
- **@react-pdf/renderer** — generates invoice PDFs
- **shadcn/ui** + Radix primitives for base components

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The dev server uses Turbopack.

```bash
npm run build   # production build
npm run start   # run the production build
npm run lint    # eslint
```

## Environment variables

Create `.env.local` (gitignored) with:

```bash
# Outgoing email (enquiries, quotes, invoices)
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASSWORD=
IBC_EMAIL=

# Supabase (enquiries, orders, invoices, menu prices)
SUPABASE_URL=
SUPABASE_ANON_KEY=

# Admin dashboard auth
ADMIN_PASSWORD=
ADMIN_TOKEN=
```

Without these, the public site still runs, but catering bookings, emails, and the admin dashboard won't work.

## Project structure

```
src/
├── app/
│   ├── (site)/              # Public-facing pages
│   │   ├── page.tsx         # Home
│   │   ├── about/
│   │   ├── menu/
│   │   ├── catering/        # Catering info + booking form (catering/book)
│   │   └── branch(es)/      # Branch locator / detail pages
│   │
│   ├── admin/
│   │   ├── page.tsx         # Admin login
│   │   └── dashboard/       # Protected CRM (see Auth below)
│   │       ├── enquiries/        # Catering enquiries + quote builder
│   │       ├── new-quote/        # Custom quote wizard
│   │       ├── invoices/         # Create / edit / list invoices (PDF)
│   │       ├── orders/           # Order status management
│   │       ├── menu-prices/      # Edit menu item prices
│   │       ├── history/          # Past activity
│   │       └── settings/         # Company settings (used on invoices)
│   │
│   └── api/
│       ├── admin/            # Auth, invoices, custom quotes, menu items, settings
│       └── catering-booking/ # Public catering booking submissions
│
├── components/
│   ├── layout/        # Navbar, footer, mobile bottom tab bar
│   ├── sections/      # Homepage/landing sections (hero, brand story, dishes, etc.)
│   ├── menu/          # Menu page components
│   └── ui/            # Shared UI primitives (button, carousel, etc.)
│
├── data/              # Static content: menu.ts, catering-menu.ts, branches.ts, navigation.ts
│                      # Edit these to change menu items, prices shown by default, branch info, nav links
│
├── lib/
│   ├── supabase.ts    # Supabase client
│   └── invoice-pdf.tsx # PDF invoice template (react-pdf)
│
└── middleware.ts      # Protects /admin/dashboard/* via session cookie vs ADMIN_TOKEN
```

## Admin dashboard

- Log in at `/admin` with `ADMIN_PASSWORD`. A session cookie (`ibc_admin_session`) is checked against `ADMIN_TOKEN` by `middleware.ts` to guard every `/admin/dashboard/*` route.
- From the dashboard you can manage catering enquiries, build and send custom quotes, create/edit invoices (download as PDF or email), update menu prices, and review order history.

## Content edits (no code changes needed for most)

- **Menu items/prices**: `src/data/menu.ts`
- **Catering menu**: `src/data/catering-menu.ts`
- **Branch info** (address, phone, hours): `src/data/branches.ts`
- **Nav links**: `src/data/navigation.ts`
- **Images**: `public/images/`

## Deployment

Deployed as a standard Next.js app (e.g. Vercel). Make sure all environment variables above are set in the hosting provider before deploying.
