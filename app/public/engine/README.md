# The pairing engine

`bbp.mjs` and `bbp.wasm` are BBP Pairings 6.0.0 by Jeremy Bierema (FIDE Dutch system), built as WebAssembly by
Jairo Fernandez. They were copied unchanged from the npm package `@mipareo/engine-wasm` 0.1.0, so that a new version
of the package never reaches the app by itself.

- BBP Pairings: https://github.com/BieremaBoyzProgramming/bbpPairings, Apache License 2.0 (`Apache-2.0.txt`)
- WebAssembly build: https://github.com/jairoFernandez/pareo, MIT (`LICENSE`)
- Notices of both: `THIRD_PARTY_NOTICES.md`

Used by `src/lib/engine.ts`. After replacing the files, run `npm test`: it plays whole tournaments with them.
