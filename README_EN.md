# Open Practice Cards — v0.1.9-alpha (Local Prototype)

Open-source local demonstration prototype (`demo-alpha`) bound to `127.0.0.1` with synthetic/demo data.
Publishing open-source alpha code is allowed, but **real clinical or remote client use is prohibited** prior to an independent security review. During sessions there are no external requests, CDNs, telemetry, camera/microphone access, or Practice integration.

## Run & Two-Browser Check (Mac, Node 24)
```bash
cd open-practice-cards-v0.1.9
node --check scripts/fetch-museum-deck.mjs
npm test
npm start
```
1. Open `http://127.0.0.1:3141` in browser window/profile 1 (host), select a deck (e.g., `museum_horizons`), create a room, and copy the `roomId#token` invite.
2. Open `http://127.0.0.1:3141` in browser window/profile 2 (client), check voluntary consent, and wait for host approval.
3. Stop the server with `Ctrl + C`.

## Licenses & Local Museum Deck
- Prototype code: [MIT](LICENSE).
- Rights for `museum_horizons` images are documented separately in [docs/MUSEUM_DECK_RIGHTS.md](docs/MUSEUM_DECK_RIGHTS.md).
- Fetch the package (24–36 CC0 cards from Met Open Access API, requires internet):
  ```bash
  npm run fetch-deck
  ```
