<h1 align="center">The Lineup Lab</h1>

<p align="center">
  A barbershop booking site with a real booking system behind it.<br>
  Clients pick a cut, a barber and a free slot. Barbers see the day's book on a PIN-protected page.
</p>

<p align="center"><strong><a href="https://the-lineup-lab.netlify.app">Live site: the-lineup-lab.netlify.app</a></strong></p>

![The Lineup Lab home page](docs/screenshot-home.png)

> The Lineup Lab is a made-up shop in Brakpan, Ekurhuleni. It's a portfolio project: the bookings are real and stored on the server, but nobody will be there to cut your hair.

## What it does

**For clients**
- Browse the price list (in rand) and the barbers, with the days each one works.
- Book in four steps: **cut → barber → time → details**. Choose a barber, or "anyone available" for the most open times.
- See only times that are actually free. Each slot accounts for how long the cut takes, the shop's hours, the barber's days off and existing bookings.
- Get a six-character booking code, add the appointment to any calendar app (`.ics`), and find or cancel the booking later with the code and phone number.

**For barbers** (at `/admin`, behind a PIN)
- See any day's bookings, filtered by barber, with the booking count and the day's takings.
- Mark bookings as done or no-show, undo, or cancel one to free the slot.

<p align="center">
  <img src="docs/screenshot-phone.png" width="320" alt="Choosing a barber on a phone">
</p>

## How double booking is prevented

Bookings are held in 15-minute blocks. A 45-minute skin fade at 10:00 holds three blocks: `10:00`, `10:15` and `10:30` for that barber.

Each block is a key in [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/), written with `onlyIfNew`. When two clients race for overlapping times, only one write per block succeeds. The loser releases whatever blocks it had already taken and gets a "someone just booked that time" message. With "anyone available", the server tries each barber in turn, least busy first.

The API also re-checks everything the browser sends: the cut, the barber's days, opening hours, the 15-minute grid, 30 minutes' notice for same-day bookings, the two-week booking window, and the name and phone format. See [`netlify/lib/store.ts`](netlify/lib/store.ts) and [`shared/slots.ts`](shared/slots.ts).

## API

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/api/availability?date&service&barber` | Free start times for a day |
| `POST` | `/api/bookings` | Make a booking |
| `GET` | `/api/bookings/:code?phone=` | Look up a booking |
| `DELETE` | `/api/bookings/:code` | Cancel, with `{ phone }` in the body |
| `GET` | `/api/admin/bookings?date=` | The day's bookings (needs the `x-admin-pin` header) |
| `PATCH` | `/api/admin/bookings/:code` | Set the status: done, no-show, confirmed or cancelled |

A client proves a booking is theirs with the phone number. A wrong code and a wrong number get the same answer, so neither can be guessed on its own. Every endpoint is rate-limited per IP.

## Built with

- [React 19](https://react.dev) and [TypeScript](https://www.typescriptlang.org) in strict mode, built with [Vite](https://vite.dev)
- [Netlify Functions](https://docs.netlify.com/build/functions/overview/) for the API and [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/) for storage
- Shared code in [`shared/`](shared/): the shop's settings, slot logic and validation run in both the browser and the API
- [Vitest](https://vitest.dev) for tests and [oxlint](https://oxc.rs) for linting
- Plain CSS, with no UI framework. Self-hosted [Anton](https://fonts.google.com/specimen/Anton) for display type

## Run it locally

You need Node.js 20 or newer.

```bash
git clone https://github.com/WanadeBotman/lineup-lab.git
cd lineup-lab
npm install
cp .env.example .env   # then set ADMIN_PIN
npm run dev
```

Open http://localhost:8888. `npm run dev` runs the site, the API and a local copy of the storage together, through the Netlify CLI.

| Command | What it does |
| --- | --- |
| `npm run dev` | Site, API and storage at localhost:8888 |
| `npm test` | Unit tests for slots, dates, phone numbers and codes |
| `npm run lint` | Lint the code |
| `npm run build` | Type-check everything and build to `dist/` |

## Change the shop

Services, prices, barbers, working days and opening hours all live in [`shared/shop.ts`](shared/shop.ts). The site and the API both read from it, so editing that one file changes both.

## Photos

All photos are from [Unsplash](https://unsplash.com) and are used under the [Unsplash License](https://unsplash.com/license). They show other shops and other people, not real staff of this made-up shop.

## Licence

[MIT](LICENSE) © Wanade Botman
