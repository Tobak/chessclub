# Third-party notices

## BBP Pairings

Pareo computes Swiss-system pairings with **BBP Pairings** by Jeremy Bierema,
<https://github.com/BieremaBoyzProgramming/bbpPairings>, vendored in
`vendor/bbpPairings` at release v6.0.0 (commit in `vendor/bbpPairings/UPSTREAM_COMMIT`).

Copyright 2016-2026 Jeremy Bierema. Licensed under the Apache License,
Version 2.0 (`vendor/bbpPairings/Apache-2.0.txt`).

The vendored sources are **unmodified**. Pareo adds a separate C ABI shim
(`crates/bbp-pairings/cpp/bbp_ffi.cpp`) that mirrors the pairing path of
upstream's `main.cpp` with in-memory strings instead of files; upstream's
`main.cpp` is not compiled. Only the Dutch system is exposed to the app.

Its interface follows the JaVaFo advanced user manual, used by BBP Pairings
with permission of JaVaFo's author, Roberto Ricca.
