# Ayla

- Edit `src/index.html` (readable source). Never edit the root `index.html`: it is generated.
- After any change run `npm install` (once) and `npm run build`; commit both `src/index.html` and the rebuilt `index.html`. GitHub Pages serves the repo root.
- `npm run serve` builds and serves on http://localhost:8000.
- `sw.js` (service worker, not built) makes the site open instantly and offline: the page, fonts and images come from the cache first and are refreshed in the background; when the page changed, the worker posts `ayla-new` and the page reloads the next time it comes back to the foreground. Each return to the foreground also sends `ayla-check` to the worker, and a new version found then reloads at once unless the user has already tapped or a panel is open. It is not registered on localhost unless you add `?sw=1`. When you add a file the page needs, add it to `ASSETS`; when you change `sw.js`, bump `CACHE` (`ayla-v3` → `ayla-v4`).
- Images: `ayla.webp` (animated header photo), `ayla.gif` (fallback for old TV browsers), `ayla.jpg` (reduced motion), `og.jpg` (link preview), `icon-*.png` + `manifest.webmanifest` (home screen).

## Running
Use `npm run serve` (http://localhost:8000). Opening the file directly works, but the self-hosted fonts fail under `file://`.

Settings come from the `CONFIG` object (section `==== AYARLAR ====`) and can be overridden with URL query params, read by `qp()`:
- `lmp=YYYY-MM-DD`, `cycle=28`: gestational age is counted from the last menstrual period (LMP)
- `name=...`: the name shown on the page
- `rotate=N`: seconds between page changes on the TV (default 25; `0` turns rotation off)
- `theme=auto|light|dark`: auto follows the device setting by day and is dark at night
- `night=0`: turns off the 22:00–07:00 night mode (dark theme, and on the TV `data-night` dims `#stage` and `#sky`)
- `page=2`: opens on page 2
- `born=YYYY-MM-DD&bornG=3300&bornCm=50`: post-birth mode (`isBorn()`, `dailyBorn()`, `data-born`)

Useful for testing: `?theme=dark&night=0`, `?theme=light&night=0`, `?rotate=4` or `?page=2` to see page 2 quickly, and `?born=2026-01-01&bornG=3300&bornCm=50` for the post-birth view.

## Architecture (look these up by name)
- **Two layouts.** TV: a fixed 1920x1080 `#stage` that `fit()` scales to the window. Page 1 is the countdown, ring and trimester bar; page 2 ("Yolculuk") holds the charts and the week strip. `show()` and `restartRotation()` switch between them. Phone: `fit()` sets `html.m` when width < 820 or the screen is portrait; both pages then stack and scroll with no scaling.
- **OLED protection.** `pixelShift()` nudges the stage by a few px every 3 minutes (TV only).
- **Virtual now.** `VT` is the time shown while the ring is dragged (`ringShow`, `ringAngle`, `ringUp`). Always read the time through `nowMs()` / `nowDate()`, never `Date.now()`, so every card follows the scrub. Theme and clock use real time.
- **Render loop.** `render()` runs every 5 s and calls `applyTheme`, `applyLook` (background and letter softness shift with progress), `daily()` (charts, redrawn once an hour or when the day changes; reset `lastDay = ''` to force a redraw), `precise()` and `live()`. `liveLoop` runs on requestAnimationFrame to update the fast-moving digits.
- **Data.** Growth table plus `hadlock()` for weight; `fhr()` for heart rate; `SCANS` (`==== ULTRASON RAPORLARI ====`): add new reports to the end of this list.
- **Features.**
  - Night sky canvas: `SKY`, `skyDraw`, `skyMoon` (a star for each day, a moon that fills with progress)
  - Heart overlay: `openHeart`, `frame`, `ecgAt`, Web Audio `thump` and `schedule`
  - Ultrasound mini-game: `usOpen`, `usFrame`, `usDo`, with tilt and microphone input
  - Detail panels: `inOpen`, with the name story `nameRun` and `nameSound`, plus `panelCal` (week-by-week calendar to the due date, opened from the days-left number), `panelSign` and `panelWeather` (static İzmir climate data)
  - Rotating facts: `factNext`
  - Milestones: `checkMarks` and `celebrate`
  - Return-visit toast: `checkVisit`
  - Charts with tap-to-inspect and pinch zoom: `inspectable`, `gestures`, `stripZoom`, `tlTo`
- **TV remote and keyboard.** A `keydown` handler in the `Kumanda` section. Left and right change pages; OK opens the heart; up goes to the fact; down opens the ultrasound; Back closes. The Back key codes 8, 27, 461, 10009 and 10182 cover different TV brands.
- **localStorage** holds milestones, the last visit, facts already seen and the tilt setting. Every access is wrapped in try/catch.

## Conventions
- Comments and UI text are in Turkish. Decimals use a comma and thousands use a dot (`dec()`, `thousands()`).
- Code is ES5: `var`, `function` declarations, no modules, classes, arrow functions, `let`/`const`, template literals or other ES2015+ syntax. `build.mjs` minifies with terser `ecma: 5` so the output stays ES5 too; don't raise it. It must run on old TV browsers, so guard newer APIs (`window.matchMedia && ...`, `addEventListener || addListener`).
- `$()` is `document.getElementById`. Small helpers are `el()` and `makeSvg()` for SVG, and `V()` and `A()` to read theme CSS variables.
- Errors that don't matter are swallowed with `catch (e) { /* yoksay */ }`. Keep the binding: a bare `catch {` is ES2019 and is a syntax error that stops the whole script on old TV browsers.
- Every TV size has a matching `html.m` mobile override; TV-only rules use `html:not(.m)`. When you add or resize something, do both.
- Overlays (`.ov`) open and close with `ovShow()` / `ovHide()`, never by setting `hidden` directly, so they animate in and out.
- New animations or transitions must be added to the `@media (prefers-reduced-motion:reduce)` block (`Azaltılmış hareket`). JS animations check `prefers-reduced-motion` (`SKY.calm`, the `calm` variables) and should stay still when it is set.
- Keep numbers from jittering:
  - use `font-variant-numeric: tabular-nums` on changing digits
  - use `setDigits()` (one span per digit, class `dg`) and `liveNum()` for the live counters
  - give header items fixed widths (`.clock`, `#heartBtn`, `#usBtn`, `.nameb` min-width) so scrubbing doesn't move the buttons
- Themes are CSS variables on `html[data-theme]`. The dark theme is the `:root` default and the light theme overrides it. `.ov` overlays (heart, ultrasound) always stay dark. Use the `--pk`, `--tint` and similar RGB-triplet variables as `rgba(var(--pk), a)`.
- The Fraunces SOFT axis is driven by `--soft`; it must not change text width.

## Checking work
Keep temporary files outside the repo.
1. **Lint the source.** Extract the inline script from `src/index.html` and run ESLint with `js.configs.recommended`, `ecmaVersion: 5`, `globals.browser` plus `Float32Array`/`Uint8Array`, and `no-unused-vars` with `caughtErrors: 'none'`.
2. **Check the build is ES5.** After `npm run build`, extract the script from the root `index.html` and parse it with ESLint at `ecmaVersion: 5` (no rules). A parse error there breaks old TVs.
3. **Visual check.** Playwright with the installed Chrome (`chromium.launch({ channel: 'chrome' })`), serving the repo over HTTP (`npm run serve`, or `context.route` reading files from disk) so the fonts load. Check 1920x1080 and 390x844, `?theme=dark&night=0` and `?theme=light&night=0`, `&page=2` for page 2. Look at the screenshots and the console.

## Images
- Export at about twice the largest display size, never larger than the source. Animated photos ship as WebP with the GIF as a `<source>` fallback; keep the source's frame timing and loop, and compare a frame side by side before committing (`webpmux -info` shows duration and loop).

## Project rules (from the user)
- "Commit and push" means commit directly to `main` and push. Do not create a branch or PR.
- Never add disclaimer lines to the site, such as "ask your doctor" or "these numbers aren't real".
