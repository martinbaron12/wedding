# Weddingo 💍

**All-in-one wedding website & planning platform.** Couples get their own wedding site on a custom subdomain, plus a complete toolkit to manage guests, RSVPs, seating, music and photos — all in one place.

🔗 **Live demo:** [wedding-alpha-olive.vercel.app](https://wedding-alpha-olive.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Neon-PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-payments-635BFF?logo=stripe&logoColor=white)
![Vercel](https://img.shields.io/badge/deployed_on-Vercel-000000?logo=vercel&logoColor=white)

---

## ✨ Features

### For couples
- **Personal wedding website** — every wedding runs on its own subdomain (`<slug>.<domain>`)
- **Visual editor** — build the page from blocks, customise colours, fonts and themes
- **Guest management** — categories, dietary requirements, notes, filtering and sorting
- **Invitations & RSVP** — each invitation has a unique code; guests confirm attendance online through a customisable RSVP form
- **Seating planner** — drag & drop guests to tables and seats, with a visual room map
- **Music** — guests suggest and vote for songs, the DJ gets their own access
- **Photo gallery** — guests upload photos straight from their phones
- **Email notifications** — RSVP notifications, password reset

### Free tools
- **Save the Date & wedding countdown** — no registration needed; pick a template or design your own poster, share a link, add it to a calendar, download it as an image
- **AI template generation** — admins can turn an uploaded image into a new template (Claude API)

### Platform
- **Accounts & multi-tenancy** — one account can manage multiple weddings
- **Payments** — one-off wedding site purchase via Stripe Checkout, with webhooks for refunds and disputes
- **Admin dashboard** — usage metrics, template management
- **SEO** — Open Graph images, sitemap, robots, per-page metadata
- **Legal pages** — terms of service, privacy policy, contact

## 🛠 Tech stack

| Area       | Technologies |
|------------|--------------|
| Framework  | Next.js 16 (App Router, Server Actions), React 19, TypeScript |
| Styling    | Tailwind CSS 4 |
| Database   | PostgreSQL (Neon serverless), Drizzle ORM, Drizzle Kit migrations |
| Payments   | Stripe Checkout + webhooks |
| Storage    | Vercel Blob (photos, uploaded images) |
| Email      | Resend |
| AI         | Anthropic Claude API |
| Other      | dnd-kit (drag & drop), Zod (validation), QR codes |
| Hosting    | Vercel |

## 🚀 Getting started

### Prerequisites
- Node.js 20+
- A PostgreSQL database (e.g. a free [Neon](https://neon.tech) project)

### Setup

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL and other keys
npm run db:migrate           # apply database migrations
npm run user:add             # create an organiser account
npm run dev                  # http://localhost:3000
```

Only `DATABASE_URL` is required to run locally. Stripe, Resend and Anthropic keys enable the related features — without them the app falls back gracefully (e.g. emails are printed to the console and sites are free).

### Useful scripts

| Command               | Description |
|-----------------------|-------------|
| `npm run dev`         | Start the dev server |
| `npm run build`       | Production build |
| `npm run lint`        | Run ESLint |
| `npm run db:generate` | Generate a migration from schema changes |
| `npm run db:migrate`  | Apply migrations |
| `npm run db:studio`   | Open Drizzle Studio |

## 📁 Project structure

```
.
├── app/
│   ├── actions/          # server actions (guests, RSVP, seating, photos, ...)
│   ├── lib/              # auth, billing, email, theming, rate limiting, ...
│   ├── components/       # shared UI
│   ├── editor/ design/   # website & RSVP form editors, theming
│   ├── guests/ invitations/ seating/ music/ fotky/   # planning tools
│   ├── save-the-date/ odpocet/   # free Save the Date & countdown
│   ├── admin/            # platform admin & metrics
│   └── api/              # Stripe webhook, uploads
├── db/
│   ├── schema.ts         # Drizzle schema
│   └── migrations/       # SQL migrations
└── proxy.ts              # auth guard for admin pages
```

## 🌍 Localisation

The user interface is in **Slovak** 🇸🇰, as the product targets the Slovak market.
