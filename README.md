# Twilight Struggle App

A single-screen PWA to keep beside a game of Twilight Struggle (Deluxe Edition). Unofficial fan tool.

- **4 Ops Cards**: count the 4 Ops cards each side has played. `−` asks for a second tap before it subtracts.
- **Success Rolls**: pick −5…+5 on a wheel and confirm; each side's sum stays hidden until **End**. The log shows the last 3 rolls.
- **Dice EV**: pick 1–6 and add; each side's average stays hidden until **End**.
- **End / New Game** (header): End asks for a second tap, then reveals the results and locks the trackers; New Game asks **Offline** or **Online**.
- **Guide** (the **?** beside the title): plays a short scripted game step by step, from the first card to an online room. It runs on its own in-memory game and a mock server: the real game and rooms are never touched. See `docs/superpowers/specs/2026-12-08-onboarding-tour-design.md`.

**Language**: Polish or English, chosen in the Cards tab's filter panel (before any choice, the phone's language). English uses the GMT card names and the game's terms (Ops, Early/Mid/Late War, realignment); Polish those of the Polish edition. Texts live in `src/i18n` (i18next).

Progress is saved in `localStorage` on every change and restored on launch, until New Game.

## Sync

Phones at the same table share a game through a [Convex](https://convex.dev) server, in **rooms**: each holds one online game and has a four-sign code (capital letters, digits 2–9 and `# @ & + = ? ! %`; no look-alikes such as 0/O or 1/I). No accounts: the code is the way in. Rooms with no change for 30 days are cleared by a daily cron.

- **New Game → Online** opens a new room with a fresh game and shows its code. On a phone already in a room it starts over in that room instead, so every phone in it resets.
- **New Game → Offline** starts a game on this phone alone. An offline phone never contacts the server, except while the people panel looks up a code.
- **The people icon** in the header: on an offline phone it takes a room's code (the last room is filled in) and offers to **join** it (two taps; this phone's game is replaced for good). In a room it shows the code to read out to the other player, the connection, and **Leave and play offline**, which keeps the game on screen, with or without a connection; the room stays for the others, and the phone can rejoin later.

Without `VITE_CONVEX_URL` (tests, or a checkout with no `.env.local`) there is no sync: New Game is one tap and the people icon is hidden.

React + TypeScript + Tailwind CSS v4, built with Vite and `vite-plugin-pwa` (offline, installable). Styling follows the Twilight Struggle App design system.

## Scripts

```sh
pnpm install
pnpm dev         # dev server + `convex dev` (syncs convex/ to the dev deployment)
pnpm dev:app     # dev server only
pnpm test        # Vitest + Testing Library
pnpm build       # type-check, build, generate the service worker
pnpm preview     # serve the production build
```
