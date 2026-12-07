# On Empty — Parking Hustle

An original p5.js parking-career game prototype. The current build uses a custom dusk-city environment plate with a playable vehicle layer, keyboard steering, hidden randomized curb outcomes, delivery contracts, parking forecasts, a cash economy, upgrades and a career-ending bankruptcy state.

## Run locally

Serve this directory with a static file server, for example:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`. p5.js and the typefaces are loaded from CDNs, so the first load needs an internet connection.

## Controls

- **WASD / arrow keys:** steer the car
- **E / Space:** try the nearest marked curb space
- The side panel includes keyboard alternatives for parking, circling and the garage

## Supabase research storage

1. Run `supabase/schema.sql` in the Supabase SQL Editor.
2. In `config.js`, use the project's URL and **publishable** key.
3. The first screen explains the anonymous study data and requires explicit consent before creating a participant/session record.

The browser writes pseudonymous participant and session IDs, job choices, forecasts, parking options and outcomes, decision latency, wallet transactions, upgrades, and career endings. It does not request a name, email, contacts, GPS, or device location. The random parking probability and roll are hidden in the game interface and included in research event payloads. Since this prototype runs its game logic in the browser, those values are not cryptographically secret from someone inspecting the source. A study release that requires tamper-resistant odds should move random outcome resolution to a Supabase Edge Function.

The database is insert-only for the browser role. Never put a `service_role` key in `config.js` or any browser file. If Supabase rejects a write, the game remains playable in local mode and clearly indicates that the run is not being saved.

## Scope

This is a fixed-scene 2.5D browser game, not a GTA V modification or a full open-world driving simulator. The background and original car art are custom-made for this prototype. Driving, parking attempts, decisions, progression, and data capture are implemented in p5.js and browser code.
