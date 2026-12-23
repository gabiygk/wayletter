![Four phones showing Wayletter: your trips, a trip at night, picking places and the map](docs/images/wayletter.png)

# Wayletter

**A trip planner for Japan that looks like a picture book. Plan alone or with everyone who's coming.**

Pick your places, invite your people and scroll through the trip from the first flight to the last. It started as a planner for one real trip for two, and is now becoming an iPhone app.

> **Where it stands:** the app runs on the iPhone simulator and in a browser on your own computer. It isn't in the App Store yet. The [online demo](https://wayletter.netlify.app/?demo) is the earlier version for two.

## What it does

![Four phone screens: a trip, inviting people, Osaka, and all your trips](docs/images/screens.png)

- **Starts in a minute.** A name and a sticker, no password. Pick places in the order you'll go and say how many nights.
- **Brings people in.** Send an eight-letter code. They see the trip first, then join. Up to twelve people can plan together.
- **Holds all your trips.** Tap one to switch. Finished trips move to "Been there".
- **Finds the holes.** It points out nights without a hotel and rides nobody has booked, and knows Okinawa needs a flight, not a train.
- **Puts places on a map.** Pick a suggestion, type a name or paste a Google Maps link. Each one becomes a sticker.
- **Splits the cost.** Enter prices in any of 15 currencies, then see the whole trip or only your share in dollars.
- **Watches the news.** Around your travel dates it shows earthquake and tsunami news from Japan's weather agency.
- **Lets you leave.** Delete your account from the app. It first tells you which trips go and which stay for the others.

Reading booking emails works in the earlier version and is on its way here. For now it only shows in the example trip.

## Six looks

Everyone on a trip shares its look. It changes the picture, the tabs and the last few words under the title.

![The six looks: Blossom, Neon night, Snow day, Big wave, Maple and Hungry](docs/images/looks.png)

## Sixty places

The first ones you see are the ones visitors go to most. The rest are sorted by region. Eighteen scenes cover them all, and a town the app has never heard of gets the one that suits its part of the country.

![Nine places, from Osaka to Chiba](docs/images/cities.png)

The look borrows from Japanese travel posters and matchbox labels: flat shapes, strong colors, heavy type. No stock photos and no gradients.

The 42 stickers are a few flat shapes each on a 48 by 48 grid, stored as code rather than image files.

![The sticker set](docs/images/stickers.png)

## How it works

```mermaid
flowchart LR
  A[iPhone app] --> C[One server function]
  B[Browser] --> C
  C <--> D[(Trips and people)]
  C --> E[OpenStreetMap search]
  C --> F[Japan Meteorological Agency]
```

- **No lost edits.** The app sends small changes ("move this place to Tuesday"), not the whole trip. The server applies them to the newest copy and tries again if someone else saved first. See `applyOps` in [`model.ts`](shared/model.ts).
- **One place for the rules.** Who can see, change, invite, remove and delete is all in [`cloud.ts`](netlify/lib/cloud.ts). Storage sits behind a three-function layer in [`shelf.ts`](netlify/lib/shelf.ts), so it can move to another service.
- **Keys, not passwords.** Each phone holds a secret key and the server keeps only its fingerprint. Real sign in comes next, because today a lost phone means a lost account.
- **Works offline.** Trips open from a copy on the phone, then update.
- **Art that fits any screen.** Scenes are inline SVG that carry on to the sides on wide windows. See [`Scene.tsx`](src/Scene.tsx).

**Built with** React, TypeScript, Vite, Capacitor, MapLibre GL, Zod, Netlify Functions and Blobs, and Vitest.

## Run it

You need [Node](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev
```

Open the address it prints. Trips are saved on your computer. Run the tests with `npm test`.

**On a simulated iPhone** (needs Xcode):

```bash
npm run dev -- --port 5175
```

Then, in a second window:

```bash
npm run app:try && npx cap open ios
```

Press the play button in Xcode.

| Where | What |
| --- | --- |
| [`src/`](src) | The screens, stickers and scenes |
| [`shared/`](shared) | Trips, people and places, used by the app and the server |
| [`netlify/`](netlify) | The server |
| [`ios/`](ios), [`android/`](android) | The phone apps around the screens |
| [`test/`](test) | Tests for invites, deleting, dates, costs and more |

## What's next

Real sign in, a server online, forwarding booking emails, then TestFlight. The full list is in the [app plan](docs/APP_PLAN.md).

## The earlier version

[`docs/SETUP.md`](docs/SETUP.md) explains how to host the first Wayletter: one trip for two, a shared password, and booking emails read by Claude. Its code is in [the version before the app](https://github.com/gabiygk/wayletter/tree/208dc67).
