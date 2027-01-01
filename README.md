# Open Practice Cards — v0.1.9-alpha

Local-only open-source demonstration prototype (`127.0.0.1`) for two-party associative card sessions (host + client).

- **Documentation:** [Русский](README_RU.md) · [English](README_EN.md)
- **Rights & Assets:** Code is under [MIT](LICENSE); `museum_horizons` deck rights are tracked separately in [docs/MUSEUM_DECK_RIGHTS.md](docs/MUSEUM_DECK_RIGHTS.md).
- **Tests:** `npm test` (`tests/mvp.test.mjs`)
- **Demo:** `npm run fetch-deck` (optional CC0 fetch) then `npm start` -> `http://127.0.0.1:3141`

> Note: Public open-source alpha code is permitted, but this prototype is **not** intended for real clinical or remote client use prior to an independent security review.

## Alpha verification
7 automated tests passed on Node 24, including role isolation, history, TTL and card validation. Local browser smoke tests completed with independent host and client browser contexts. Includes 36 verified Met Open Access images (CC0), separate from the MIT-licensed code. Known limitations: desktop-first host interface; 320px-wide host can overflow horizontally, and some technique labels are not fully translated. This is not a security audit.
