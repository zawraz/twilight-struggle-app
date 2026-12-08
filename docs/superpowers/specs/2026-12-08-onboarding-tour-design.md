# Onboarding tour — design

## Why

The app's gestures (tap, swipe left/right, short and long hold, two-tap confirms) and the order of a
game's moves only make sense in context. A guided tour plays a short scripted game, one step at a
time, so a new player learns the app by doing what a real game asks of them.

## Entry

- A small **?** button in the header, right of the title. Only that button starts the tour: it never
  opens by itself on first launch.
- The tour always runs from the first step to the last, in order. No step can be skipped and there
  is no section menu. **Exit** (×) leaves at any time.

## The sandbox

The tour must never touch the real game.

- While it runs, the real game's screen is unmounted, and a second copy of the app's screen is
  mounted in its place, on a **sandbox**:
  - **Storage**: an in-memory `Storage`, given to the app through a React context. Every module
    that read `localStorage` directly (game, cards, moves, hand marks, view settings, sync mode,
    sound) reads that context instead. Seeded with no game running and the default view, sound off.
  - **Server**: an in-memory mock `SyncServer`. The online section opens and joins rooms on it, so
    Convex is never contacted.
- On exit the sandbox is dropped. The real screen mounts again from `localStorage` as it was, and an
  online phone watches its room again.
- Language is the one shared setting: changing it in the tour changes it for real.

## The coach overlay

- **Cutout**: the step's target, measured live (it follows scrolling, resizing and the longer Polish
  labels), padded a little, with a gold border. Everything else is dimmed to about 60 %.
- **Taps**: only the cutout lets taps through. Steps that only explain something block the cutout too.
- **Text**: a distinct panel docked at the top or bottom of the screen, whichever is farther from the
  cutout. It shows the section ("3 / 6 · Success roll") and the text, plus **Next** on steps that only
  explain, and **Finish** on the last one.
- **Pointer hand**: an animated hand with a pointing finger on the place to act. Kinds: tap, swipe
  left, swipe right, short hold, long hold, and drag down (also used to spin the wheel). With reduced
  motion it stands still.
- **Waiting for the right action**: a step moves on when the sandbox reaches the state it asks for. A
  card step that changes the game in any other way (wrong card, wrong direction) is undone at once,
  hand marks included, and the panel says "Not quite, try again".
- Holds are described only as a short or a long press: the app does not vibrate.

## The script (the user plays the US)

1. **Start**: a welcome step (the real game is safe), then tap New game and pick **Offline**.
2. **Cards tab, turn 1**:
   - Explain the turn and deck area. Open settings, then close them, with one line on what they hold.
   - Explain the Available / Discarded / Removed counts per side.
   - USSR headline Decolonization: tap the card, then its discard button.
   - US headline Truman Doctrine: swipe right (an event with an asterisk is removed).
   - USSR plays Nuclear Test Ban for Ops: swipe left, and the app asks who played the 4 Ops card: USSR.
   - US Olympic Games: swipe left, which is "a mistake", then **Undo**.
   - Tap the last-move strip to show **earlier moves**, then tap it again to hide them.
   - Footer: open the Discarded / Removed screen, then go back to Available / In play. The hand
     button lights up once cards are known to be in a hand.
3. **Success roll**: the USSR plays Korean War as its event (swipe right). Open the Log tab, spin the
   success wheel to **+3** (it succeeds on 4–6, and the USSR rolled a 5, so three faces would have
   failed), and confirm for the USSR. Explain the hidden sum, then the **4 Ops counter** (USSR 1, from
   Nuclear Test Ban). Open the **realignment** sheet, swipe to another modifier, and drag it shut.
4. **Turn 3, reshuffle and hands**: fast-forward to the end of turn 2. Each turn plays 14 cards
   (2 headlines and 12 action rounds), so 28 of the 38 Early War cards are played. The 10 left are 8 in
   the deck plus 1 kept in each hand. With the promo cards it is 11, so the 10 is the typical case.
   - Tap Next turn: 10 cards ≤ 16 to deal, so the 14 discards are reshuffled, and the 10 cards that
     were left are marked as in a hand.
   - Open the hand screen. Show De Gaulle Leads France: its gold hand is already what a short hold
     gives a card in the **opponent's** hand, so the step only explains it. Long-hold CIA Created to mark
     it as in **my** hand.
   - Play CIA Created (swipe right): the USSR reveals its hand. Tick Socialist Governments, one of the
     reshuffled cards, which are the only ones the picker lists. Tap OK, and it is now marked as in a
     hand too.
5. **End of game**: fast-forward to turn 10, with both sides' rolls filled in. Tap End game twice. The
   Log tab shows each side's success sum. Explain luck as "plus = good luck", and suggest a house rule
   agreed before the game, for example bonus VP for the unluckier side based on the difference.
6. **Online (mock)**: New game → Online opens a mock room and shows its code. The people button
   shows the code to read out. Then the guide has this phone play the other one: it takes the phone out
   of the room itself (no Leave step), so the open panel becomes Join a room, with the code already
   filled in. Tap Join twice. Finish.

## Calls made by Claude (not asked)

- The tour starts on the default view (two screens, swipe changes the card, short hold = opponent),
  whatever the player's own settings are, so the scripted gestures always do what the text says.
- Fast-forwards build their state with the app's own reducers, so the deck numbers are real.
- No toasts while the guide runs: they slide over the header, covering cutouts there (the people
  button in the online section), and each step's text already says what happened.
- The script's state only lives in memory: reloading the page ends the tour.
