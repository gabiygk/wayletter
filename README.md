![Wayletter on a laptop and two phones](docs/images/wayletter.png)

# Wayletter

**A trip planner for two that reads your booking emails and turns them into an illustrated journey.**

Flights, hotels and trains arrive from both travelers' inboxes. Places to visit become stickers on a map. Each stop opens with an illustrated scene. It's in use for a real trip to Japan.

### [Try the live demo](https://wayletter.netlify.app/?demo)

No sign-up. The demo trip is made up, and nothing you change is saved.

## Why it exists

Planning a trip together means confirmations in two inboxes, a shared map, a spreadsheet and a lot of "what time is our train?". Most travel apps fix that with a dashboard. Wayletter keeps one page you scroll through like a picture book, and leaves the days loose: a few places you'd like to see, not a schedule.

## What it does

![Four phone screens: a city, the map, the mail page and the budget](docs/images/screens.png)

- **Reads booking emails.** Forward a confirmation, or let a small Gmail script send it. Claude pulls out the flights, hotels and trains, including changes and cancellations. Nothing joins the trip until one of you says yes.
- **Lays out the journey.** Cities, flights and trains fall into order. It points out nights without a hotel and rides nobody has booked.
- **Keeps places on a map.** Pick a suggestion, type a name or paste a Google Maps link. Each place gets a sticker that suits it: a pencil for a stationery shop, a controller for a game cafe.
- **Knows who's flying.** Each traveler sees their own flights. Hotels, trains and places are shared.
- **Adds it all up.** One total in dollars, converted from yen and other currencies, with a button to split it.

## The design

No stock photos, no gradients, no blue. The look borrows from Japanese travel posters and matchbox labels: tomato red, sakura pink, marigold, cedar and plum, in flat shapes with heavy type.

Each kind of place has its own scene. A town the app has never heard of gets the one that suits its part of the country, and a city you come back to appears at night.

![Nine city scenes, from Tokyo in the rain to cranes in Hokkaido](docs/images/cities.png)

The 42 stickers are a few flat shapes each on a 48 by 48 grid, stored as code rather than image files.

![The sticker set](docs/images/stickers.png)

## How it works

```mermaid
flowchart LR
  A[Two Gmail inboxes] -->|booking emails| B[CloudMailin]
  B -->|webhook| C[Netlify Function]
  C -->|email and PDF| D[Claude API]
  D -->|checked bookings| E[(Netlify Blobs)]
  E <--> F[React app]
  F --> G[OpenFreeMap and OpenStreetMap]
```

A few decisions worth a look:

- **Two people, one trip, no lost edits.** The app sends small changes ("move this place to Tuesday") instead of the whole trip. The server applies them to the newest copy, and tries again if the other person saved first. See [`store.ts`](netlify/lib/store.ts) and `applyOps` in [`model.ts`](shared/model.ts).
- **AI output is treated as a guess.** Answers must match a schema, are checked again before they're stored, and wait for a person to approve them. Email text is handled as data, never as instructions. See [`email.ts`](netlify/lib/email.ts).
- **Emails are messy.** The same booking can arrive twice, change, or be cancelled before anyone opens it. Matching handles confirmation numbers that cover several flights, and two travelers on one flight with separate tickets.
- **The map matches the app.** Free OpenStreetMap data, restyled in the app's own colors, in [`TripMap.tsx`](src/TripMap.tsx).
- **Art that fits any screen.** Scenes are inline SVG. On very wide windows their edges carry on to the sides, so nothing is cropped or stretched. See [`Scene.tsx`](src/Scene.tsx).

**Built with** React, TypeScript, Vite, MapLibre GL, Zod, Netlify Functions and Blobs, the Claude API, and Vitest.

## Run it

```bash
npm install
npm run dev
```

Then open `http://localhost:5173/?demo`. Run the tests with `npm test`.

To host one for your own trip, with email, follow the [setup guide](docs/SETUP.md).

| Where | What |
| --- | --- |
| [`src/`](src) | The screens, stickers and scenes |
| [`shared/`](shared) | What a trip is made of, used by the app and the server |
| [`netlify/`](netlify) | Sign-in, saving, email reading and place search |
| [`gmail/`](gmail) | The script that finds bookings in Gmail |
| [`test/`](test) | Tests for dates, email matching, cancellations and more |
