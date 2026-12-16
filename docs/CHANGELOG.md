# Changelog

## Unreleased — field tools and safer backups
### Added
- Calculators on the cheat sheets: 4–20 mA ↔ process value (with percent of span, volts on a 250 Ω input and what the current means, including no-current and fault levels), and Ohm's law from any two of volts, amps, ohms and watts. They use the sheets' own formulas, accept a decimal comma ("0,250"), a k or M suffix and a typographic minus, say how an ambiguous entry like "3,600" was read, and are left off printouts. A fault or no-current reading shows no process value, a value outside the range says a transmitter would saturate, and a negative current points to reversed meter leads.
- Search finds troubleshooting flowcharts, field devices, cheat sheets, the day-one checklist, every simulator machine, the wiring trainer, Review and practice exams. Typing a symptom without the apostrophe ("motor wont start") finds the flowchart; "4-20" and "4–20" match alike. A cheat sheet result opens that one sheet, and the sheet you pick stays in the address, so a reload or shared link opens it.
- Backups hold everything the app keeps: progress, every machine's saved program, the day-one ticks and the settings. Progress stays where older files had it, so old backups still restore and older versions can still read new files.
- Restoring a backup shows what the file holds next to what's on this device first (XP, lessons, faults found, exams, programs), warns when the file has less XP, and can be undone until you leave Profile. The restore is written to storage before "Progress restored" shows, a second tap can't run it twice, a program in the file that can't be read leaves the device's program alone, and a file from a newer version is refused with a plain explanation.
- Profile shows when you last saved a backup and whether the browser has agreed to keep your data; one tap asks it to. The installed app asks on its own. A quiet reminder on Learn offers a backup once you have 3 lessons done and none in 30 days ("Not now" hides it for 14 days).
### Changed
- The ladder editor's Move, Undo and Redo buttons are full 44 px square touch targets (were 36 px).
- Erasing right after a change can no longer be undone by a save that was still waiting.
- Profile messages for errors read in the alarm color, and screen readers announce each new message.
- When a screen can't download while the phone is online (usually a new version replaced it), the message says the screen needs a reload instead of saying you look offline.
- The 3D setting's hint no longer says 3D is "coming".
- Test coverage gate also covers the backup reader and the calculators (560 unit tests).

## 1.0.0 — 2026-11-20 — Phase 6: finish
The first full release: a 60-lesson course from zero to expert, a real PLC engine and ladder editor, eight machines in 3D, Fault Hunt, a wiring trainer and a full field reference. Every page meets Lighthouse 95+ on a phone, 659 automated tests, and the browser suites run against the live site after each deploy.
### Fixed
- B-014: a saved setting of the wrong type (from an old version, an edited file or an extension) crashed Learn, lessons and the simulator. Each setting is now checked and falls back to its default.
- B-015: an imported or shared program with missing operands crashed the simulator, even after reload.
- B-016: a link with a broken % escape showed a blank page; it now shows "not found".
- B-017: hardware links named like built-in object properties ("constructor") crashed the page.
- B-018: double-tapping a wire's remove button removed two wires.
- B-019: a double-tap on a wrong Fault Hunt answer was charged twice; replaying a solved hunt paid full XP every time (now full XP once, 10 for a faster time).
- B-020: "Erase all progress" left other machines' programs and the day-one ticks behind.
- B-021: a long name ran off the certificate; lines now shrink to fit.
- Imported backups with impossible numbers (XP beyond what the course can award, scores outside 0–total) are rejected or clamped.
- Unknown wiring, Fault Hunt and summary links show "not found" like every other page; a cut-off share link says so.
### Added
- README rewritten with current numbers, new phone and desktop screenshots and a short demo animation (`node scripts/readme-media.mjs` regenerates them).
- Engine test coverage is part of the gate (`npm run verify` fails under 95 % lines / 90 % branches; now 97.7 % / 91.8 %).
- About states that certificates and scores are practice records, not a qualification.
- Practice exams: leaving mid-sitting (back button, another screen) and coming back offers Resume with your answers kept; the timer keeps counting while you're away, and a finished timer marks the sitting.
- QA checks: every route at 320 px with the longest allowed name, and every main screen with damaged saved data.
### Changed
- 3D drive: the terminal cover shows which end is line (L1 L2 L3, ground) and which is motor (T1 T2 T3), with cover screws and cooling slots; air outlet slots on top.
- 3D meter: a dark face in a yellow rubber holster, and four input jacks (V Ω, mA µA, A, COM) like most handheld meters. The red lead moves to the jack the dial setting needs, and the jacks in use are lit.
- 3D standby generator: roof cap, lifting eyes, a muffler on brackets feeding the exhaust stack with a rain cap, door handles, a radiator core behind the fan, and larger GENERATOR / MAY START AUTOMATICALLY labels.
- 3D lift station: the 1–3 m level marks are large enough to read on a phone and clear of the float tag.
- Faster first load. Lighthouse mobile on live, all 41 route samples: before, 36 passed (lessons up to 2.93 s); now all pass, performance 97–100, accessibility, best practices and SEO 100, LCP 1.2–2.33 s, CLS 0:
  - A lesson downloads only the file that holds it (6–24 KB) instead of all 60 lessons (80 KB), and a direct link fetches that file straight away.
  - Lessons with a hands-on task, and Fault Hunt, start loading the workbench after the page text has painted, not before.
  - Study summaries: the track list no longer downloads every lesson; a track's summary loads only that track's lessons when opened.
  - A direct link to a Fault Hunt fetches the hunt screen's code at full priority.
  - Practice exams: the start screen no longer downloads the question bank (every lesson); it loads in the background after the page paints, ready for Start.

### Release gate (live, 2026-11-20)
- Live e2e: all suites green, 140/140 feature checks; every route axe 0, no console errors, no sideways scroll.
- Lighthouse mobile on live, all 41 route samples: performance 97–99, accessibility, best practices and SEO 100, LCP 1.23–2.35 s, CLS 0.
- 519 unit tests; engine coverage 97.7 % lines, 91.8 % branches (gated).
### Known issues
- 172 details are still marked "check your manual" (docs/VERIFY.md), and all safety text is training material: both need a qualified controls person's review.
- Policy and privacy text are templates until a lawyer reviews them.
- Whether a counter reset (RES) also clears its count-up/down bits is unconfirmed; the simulator keeps them.
- On very slow 3G, a lesson opened from a direct link shows the header bar for a few seconds before the lesson.

## 0.10.0 — 2026-11-19 — Phase 5: Reference
### Added
- Brands side by side: compare up to three PLC platforms on addressing, timers, counters, going online, forcing, upload/download, backups, firmware and gotchas.
- Field devices: 19 generic devices (sensors, operator devices, motor control, safety devices, process instruments) with a 3D model, wiring, print symbol, failure modes and safe tests.
- Cheat sheets to print or save as PDF: wire colors, contact numbering, NEMA vs IEC symbols, 4–20 mA math, Ohm's law and power, drive fault families.
- Day one at a new plant: a checklist you can tick (saved on the device) and export.
- Troubleshooting flowcharts: motor won't start, motor trips, input not seen, output on but device off, analog reads wrong, communication lost, VFD faults. Each step says what to check and when to lock out first.
### Changed
- Fact check of everything marked "check your manual": corrections (for example current HMI software names, the PowerFlex 40 replacement, MicroLogix 1500 Ethernet, LOGO! programming, NFPA 660 replacing NFPA 61) and safer general wording where a detail varies by model.
### Fixed
- Simulator: DIV by zero now behaves like Logix (minor fault, and the destination gets Source A for integers or infinity for REAL) instead of leaving the destination unchanged.
- B-013: a change followed by a very quick reload (a ticked checklist item, a setting) could be lost. Saved data now goes to the fast local copy first.
- The 3D memory-leak check waits until geometry and texture counts hold steady for 2 s before both readings (it could fail on a busy machine).
- Reference loads faster on a slow phone: the index needs one 2 KB file instead of twelve (about 60 KB), and each view behind it (brand guides, glossary, hardware, field devices, compare and the rest) loads when opened. A direct link to one of them fetches its code straight away. Lighthouse on live, Reference index LCP 2.64 → 1.83 s, Brands side by side 2.88 → 2.06 s, Field devices 2.86 → 2.28 s.
- Field device pages read lesson titles from the small catalog instead of downloading every lesson (80 KB).
- The overload reset test allows for slow CI machines (the overload cools for about 35 s of simulated time).
### Release gate (live, 2026-11-19)
- Live e2e: all suites green, 137/137 feature checks; routes axe 0, no console errors, no sideways scroll at any tested width.
- Lighthouse mobile on live: performance 98–99, accessibility, best practices and SEO 100 on learn, sim, troubleshoot, wiring, reference, profile, reference/compare and reference/devices; LCP 1.83–2.28 s, TBT ≤ 6 ms, CLS 0.
### Known issues
- Other deep links (a glossary term, a brand guide, a hardware model) paint their heading only after their code arrives; not yet measured on live. Phase 6.1 extends the instant HTML heading to sub-pages.
- 172 details are still marked "check your manual" (listed in docs/VERIFY.md) for an expert or a sourced check.
- Whether a counter reset (RES) also clears its count-up/down bits is unconfirmed; the simulator keeps them.
- 3D detail and materials polish is planned for Phase 6.

## 0.9.0 — 2026-11-17 — Phase 4: premium UI, 3D and motion
### Added
- The page heading now appears with the HTML, before any app code has loaded (first paint about 1 s sooner on a slow phone).
- Every 3D view opens on a blueprint-style still of the same scene from the same angle, then fades into the live view.
- Screen changes crossfade, and a lesson card grows into its lesson (browsers with View Transitions; others get a short fade). Reduced motion makes every change instant.
- A design system: `docs/DESIGN-SYSTEM.md`, tokens for color, size, type, depth and motion, a component kit, and a styleguide page (About → Styleguide).
- Toast messages, empty-state and error-state components.
- 3D: one material library (brushed and machined steel, copper, tinned, powder coat, enamel, plastics, rubber, glass), room reflections, soft baked contact shadows under equipment and on the panel backplate.
- 3D detail on shared parts: motor fins, end bells, terminal box screws, nameplate and lifting eye; cabinet door seam, hinges and handle; pipe flanges; valve yoke; riveted nameplates. Pilot lights show their color when off and glow when on.
- Machine scenes have Reset / Front / Side / Above views with an eased camera move.
- What's inside: parts are drawn as what they are (capacitor cans, heatsink fins, coil windings, bimetal strips, terminal screws, circuit boards) and each carries its name once the device is pulled apart.
- Tapping a hardware card grows it into its 3D viewer; Profile numbers count up.
- Conveyor scene: head and tail pulleys, idler rollers, side rails, framed legs and a gearbox. Data center scene: server-rack fronts with status lights, a pad-mount transformer with fins and bushings, a generator on a skid with louvers.
- Pump station scene: clearer water so both pumps show, ribbed pumps with power cables, a concrete rim, an access ladder and a staff gauge. Mixer scene: the feed screws sit on a frame with hoppers, gearmotors and drop spouts, and the vessel hangs on its load cells. 3D meter: red and black jacks, and the black lead parked on a labelled common post.
- Every machine scene frames itself to fit the screen you're on: the whole machine in view, nothing under the controls.
- Fault Hunt has a real-looking meter display: seven-segment digits, the mode on the glass, autorange and a bar graph.
- Wiring board devices have their own faces (fuse holder, pushbutton caps, contactor slots, overload dial, sensor barrel, LEDs, resistor bands); 3D meter test points look like terminals.
- Old or mistyped links (lesson, exam, hardware model, device, brand guide) and empty filters show a designed message with a way back.
- Installed app: long-press the icon for Simulator, Fault Hunt and Reference shortcuts.
- If a screen can't download (offline) or crashes, a message explains it and offers a way back instead of a blank page.
- `npm run verify` (the whole gate, one table), `verify:live`, `shots`, `posters`, `lighthouse`.
- The simulator's machine picker is a row of cards instead of a drop-down; the highlight glides to the machine you pick.
- Level-ups and badges get a short reward message and a light buzz the moment you earn them.
- The motor panel's 3D overview frames itself to your screen like the machine scenes.
- Search tells you when nothing matches and offers words that work; an empty ladder shows a blank rung and how to start.
- The three-wire lesson figure is redrawn with proper pushbutton, contact, coil, overload and pilot-light symbols and boxed wire numbers.
- Rungs wider than the screen fade at the right edge until you scroll to the end.
- On a phone, long machines (the conveyors) turn a little toward you so they fill more of the screen.
- Hardware viewer: drives and other plate-mounted units sit on a narrow dark back panel instead of a big grey card; "Spread modules" only shows for models made of several modules.
- Lift station: easier to read — darker walls, clearer water, labelled pumps and floats, and the confined-space sign faces you. VFD fan: the motor and fan skid turns toward you so the fan shows its face.
- Wiring trainer: a live wiring diagram draws every wire you place, terminal to terminal, in its color.
- Cards that open another screen all show a chevron; certificate names no longer get cut off; the exam's Timed option is a bigger, clearer row.
- Home-screen shortcuts (long-press the app icon) have their own icons.
- On a phone, wide 3D scenes, the motor panel and exploded views use a shorter 3D window so the equipment fills it.
- Every machine scene has a "Look at" row (for example Pumps, Floats, Panel on the lift station) that glides the camera to those devices.
- What's inside: every exploded view fits your screen with all parts and names in view; names are larger on a phone and no longer overlap. The VFD's rectifier and inverter look like power modules, and its control board has a keypad.
### Changed
- Safety notes are safety yellow (faults stay red).
- Main bundle 115 → 78 KB gzipped; fonts 86 → 52 KB; logo image 99 → 7 KB.
- The saved theme applies before first paint (no dark flash for light-theme users).
- The hardware viewer draws only when something changes (it used to redraw about 10 times a second forever).
- 3D overlay buttons no longer blur the scene behind them.
- Ladder logic packs tighter on a phone, so most rungs fit without sideways scrolling.
- Light theme: green, red and blue text darkened slightly to meet AA contrast on tinted chips.
### Fixed
- B-010: LCP 2.7 s on Simulator, Troubleshoot and Wiring. Confirmed on live at release: LCP 1.68–2.21 s on the six key routes (Lighthouse mobile: performance 98–99, accessibility, best practices and SEO 100, CLS 0).
- B-011: on a slow device, opening a heavy 3D screen could log a "Transition was aborted" error. Now handled quietly; the screen always updated.
- B-012: with the light theme saved, the first screen could flash dark for a moment on a real network. The theme now applies before anything paints.
### Known issues
- 3D scenes score mostly 3–4 out of 5 in rubric reviews: materials and some object detail (drive terminals, generator, meter body) are planned for Phase 6.
- Small markings inside the motor panel are only readable in the close-up camera tours, not the overview on a phone.

## 0.8.0 — 2026-11-07 · Phase 3: graphics
### Added
- One shared 3D stage for every 3D view: quality tiers from a device test, render only on change, pause off-screen, clean disposal.
- One studio look for all 3D: shared lighting and reflections (`Lights.tsx`), soft shadows on high, a baked contact shadow on the panel backplate for depth, and a color grade per app theme — the 3D room is light in light mode and follows theme switches live.
- A live 3D scene for every machine (VFD fan with a working drive keypad, forward/reverse screw, bag conveyor with photo-eye beams and real bags, tank with live level and valve stem, lift station wet well with riding floats, data-center ATS + generator + CRAH, flour batch mixer). Everything moves from the simulation; tap a part for its wiring card. Phone framing backs the camera off on narrow screens.
- Tap a part in any machine scene and the camera glides to it (instant with reduced motion).
- A small arc at the motor contactor's contacts each time it opens under load — real, normal behavior that the arc chutes contain. Not used for faults, so it never gives away a Fault Hunt answer. Off with reduced motion.
- Fault Hunt 3D probes: the machine's test points on a terminal strip, a meter with a mode dial and a live display, the black lead on common; drag the red probe onto a terminal. Wrong or unsafe meter modes are caught and explained exactly as with the list.
- Wiring trainer (`#/wiring`, from the Simulator): 3-wire start/stop, PNP prox to a sinking input, NPN prox to a sourcing input, and a 4–20 mA loop with a shunt. Tap terminal to terminal (terminal buttons, or the 3D board). The checker powers your circuit and runs it through a test — Stop must beat a held Start, a tripped overload must block Start, buttons switch the hot side — so any correct layout passes and the first mistake is explained.
- What's inside (Reference): exploded 3D views of a thermal overload relay, an inductive prox, a digital input card and a VFD. Explode slider; tap a part (or pick it in the list) for what it does and how it fails.
- Performance budgets for every 3D view (draw calls and triangles per frame), checked in `tests/e2e/perf.mjs`.
- Leak test: the 3D panel, the hardware viewer and the machine scenes each opened and closed 20 times — contexts, GPU memory and textures stay flat.
### Fixed
- B-008: the "Failing fan bearing" Fault Hunt couldn't be solved (its culprit, the motor, had no card to tap). Motors now have device cards; a test checks every hunt is solvable.
- 3D review fixes before release: photo-eyes show what the sensor sees (not the PLC input), a jammed screw stops turning, the batch panel shows what the PLC reads, the weigh-mixer matches the program's process order, a generator with a dead battery doesn't turn, pump running lights come from the starter aux contacts, a stuck float stays stuck, the screw turns at gearbox speed, and safety cues were added (covers, confined-space sign, two-source and auto-start placards, open-door NFPA 70E notes, E-stops).
- B-009: small buttons, segmented controls and chips are 44 px tall everywhere (was 36–38 px).
- Fault Hunt meter: loop-current points explain that mA is read in series (or with a clamp), not from a terminal to common; motor-current points carry the CAT III / NFPA 70E cue; a volts reading on a loop point no longer shows a false "0.0"; a dead reading only counts as proof after the meter is proved again (live-dead-live); each mistake costs once per point and mode; lifting the probe stops the live reading; a cancelled drag sends the probe home; the meter is announced to screen readers when you measure, not on every scan.
- B-001 (mostly): the Simulator no longer redraws 3D every scan. Lighthouse mobile `#/sim` 45 → 85 locally.
- GPU-less devices open the Simulator in 2D on "auto" (3D is one tap away).

### Known issues
- B-010: LCP is 2.7 s on Simulator, Troubleshoot and Wiring (budget 2.5 s). Lighthouse performance is 95–96 on the live site (Simulator was 45).
- Spinning parts are shown slowed down on purpose (labels say so); real speeds are in the readouts.
- The 3D views are tested on a software GPU here; real-phone frame rates are checked against budgets (draw calls and triangles), not measured on devices.
- VERIFY items for 0.8.0 are listed in docs/VERIFY.md and await expert review.

## 0.7.0 — 2026-11-06 (Phase 2: machines and a VFD)
- **7 new machines** in the simulator (pick one at the top of the Simulator, or open `#/sim?m=<id>`), each with a working ladder program, wiring notes for every device, meter points, SI-unit physics tested against hand-worked values, and 4–5 injectable faults:
  - **Fan on a VFD:** accel/decel ramps, 4–20 mA / 0–10 V / keypad speed reference, terminal or keypad control, current limit, DC-bus regeneration, braking resistor, STO, and OC / OV / loss-of-reference / motor-overload trips.
  - **Forward/reverse screw conveyor:** mechanical, electrical and logic interlocks (the hardwired ones hold even if reverse is forced on), zero-speed anti-plugging.
  - **Bag conveyor:** two photo-eyes, bag counting, jam detection, pallet counter.
  - **Tank level PID:** 4–20 mA transmitter, PID fill valve tunable from the panel (watch overshoot on the trend), bad-signal and high-high protection.
  - **Lift station:** pump lead/lag with alternation, fail-to-start fail-over and an independent high-level float.
  - **Data center:** ATS with generator start, transfer, retransfer delay and cooldown, plus a CRAH chilled-water temperature PID — a utility outage visibly warms the room until the generator picks up.
  - **Flour batch mixer:** recipe weights, state machine with fault codes 901–906, dust-collector and gate interlocks, in-flight overshoot.
- **37 faults** across 8 machines, each with the symptom, what the meter shows, root cause, the fix and a safety note.
- **Fault Hunt** covers every machine, with a difficulty filter, a real meter-mode selector (ohms or amps-jacks on a live point is flagged as unsafe) and method scoring that rewards proving the culprit with the meter before naming it.
- **One machine interface** (`docs/SIM-ARCHITECTURE.md`): a declarative operator panel (buttons, switches, sliders, lights, gauges, trends, PLC-tag setpoints), shared tested physics kit, machine registry.
- **Bug caught before release:** B-007 — the new lift-station program let both pumps short-cycle on the backup float until their overloads tripped; fixed with float deadband and a 60 s hold.
- **Known issues:** B-001 (3D renders continuously; `#/sim` Lighthouse). The new machines are 2D; their 3D scenes come in Phase 3.3, including the live VFD keypad.


## 0.6.0 — 2026-11-06 (Phase 1: teach from scratch)
- **Track 0 — Start from Zero:** 11 new beginner lessons (electricity, Ohm's law and power, AC/DC and US plant voltages, series/parallel, open/short/ground faults, grounding and bonding, safety foundations, tools/PPE/meter, symbols and drawings, control panels, jobs in controls). 60 lessons in 12 tracks.
- **Every lesson meets the 8-item quality bar**, enforced by the type system and a test: why it matters on the job, a plain explainer with tap-to-define terms, an interactive figure/drill/sim task, a flour-mill / data-center / water-plant example, common mistakes, a safety note, a 3–5 question check with explanations, and linked prerequisites.
- **New interactive pieces:** "put the steps in order" and "sort it" drills in 50+ lessons; a series/parallel lamp figure.
- **Accuracy:** an independent technical review after every track found and fixed ~30 must-fix items (e.g. PPE on live measurements, stored-energy step in lockout, high-resistance-grounded systems, 32-bit REAL rounding, Logix RPI I/O timing, force install vs enable, reset never starts motion, megger safety) plus many smaller ones; a final pass confirmed all resolved. Every number in a lesson is re-computed by a unit test. 30+ new VERIFY items listed in `docs/VERIFY.md`.
- **Continuity:** a prerequisite graph (one root, no cycles, no orphans) and a test that no glossary term is used before a lesson teaches it (~150 first-use links added).
- **Skill map** (`#/skills`): zoomable prerequisite map and a screen-reader list view, with locked / ready / done / mastered states.
- **Practice exams** (`#/exam`): one per level plus the **Controls Technician Readiness** assessment — randomized from a tagged question bank (≥ 3× each sitting), optional timer, explanations at the end, per-topic breakdown, lessons to revisit. Labeled "Practice record — not a qualification or license."
- **Spaced review** is now SM-2 per question: weak topics come back sooner, missed items are re-asked at the end of the session; old review data migrates automatically.
- **Study summaries** (`#/summary`): printable (print → PDF) and Markdown export per track: why, formulas, key terms, safety points, common mistakes.
- **Certificates:** the practice-record label is now prominent on screen, on the PNG and in exports; new Readiness practice record (unlocks at 80 %).
- **Faster start:** lesson text and onboarding are lazy-loaded; main bundle 157.5 → 117.5 KB gzip (ceiling now 118 KB).
- **Bugs fixed:** B-005 a quick tap on Start/Stop could be missed on a slow device (the Phase 0 "flaky" test); B-006 161 of 192 correct answers were choice B — choices now shown in a stable shuffled order.
- **Known issues:** B-001 (simulator 3D renders continuously; Lighthouse Performance on `#/sim`) — Phase 3.1/6.1.

## 0.5.1 — 2026-11-05 (Phase 0: baseline and audit)
- **Audit, bug list and roadmap:** `docs/AUDIT.md` (every route, the 49 lessons against the 8-item quality bar, machines/faults/tasks, reference, tests, baseline numbers), `docs/BUGS.md`, `docs/ROADMAP.md`.
- **Budgets enforced:** `npm run budget` fails the build if the main bundle grows past 158 KB gzip (the v0.5.0 baseline); CI now also runs the every-feature test (`features.mjs`).
- **Fixes:**
  - B-003: "Next lesson" followed source-file order, so 9 of 49 links skipped a lesson or jumped tracks (e.g. Relays → Reading prints, skipping Protection devices). Lessons now follow course order.
  - B-004: "Up next" on Learn never recommended Track 11, so it went blank after Track 10 with 8 lessons left.
  - B-002: intro app mark rendered at 2× so it's sharp on phones.
- **Known issues:** B-001 the simulator re-renders 3D continuously (slow on low-end phones; Lighthouse mobile Performance 44 on `#/sim`) — scheduled for Phase 3.1/6.1.

## 0.5.0 — 2026-11-05
- **Motor physics rebuilt.** Real torque balance (J·dω/dt = motor torque − load torque) integrated in 1 ms steps; an illustrative NEMA design B–like torque–speed curve (≈1.5× locked-rotor, ≈2.5× breakdown, 1.0× at rated slip); current from slip via a simplified equivalent circuit (≈6× inrush, ≈1× at rated, ≈0.4× no-load) with a small supply dip during inrush; a conveyor-like load with breakaway friction; a jam now *stalls* the motor because the load exceeds breakdown torque.
- **Overload relay is a proper thermal model** (illustrative Class 10: 600 % trips in about 5 s from cold; service-factor pickup at 115 %; thermal memory) and **won't reset until it cools**: the button shows "Cooling — reset in N s".
- **Live torque–speed chart** in the motor station: motor curve, load curve, current curve and the operating point moving as you start, run, jam and coast; live speed, slip, torque and current readouts. On phones it's there too, collapsed.
- **Hardware library: 87 models, 25 brands.** New types: drives (PowerFlex 525/755/40, SINAMICS G120/V20, MICROMASTER, Altivar 320/600, Yaskawa GA500/GA800/V1000, ABB ACS580/ACH580/ACS355, Danfoss FC 102/FC 302, GS20, FR-E800, Eaton DG1, Delta MS300), HMIs (PanelView Plus 7, PanelView 800, SIMATIC Comfort/Unified, C-more EA9, Red Lion Graphite/FlexEdge, Harmony, GOT2000), safety relays (Pilz PNOZ, Guardmaster 440R) and building automation common in US data centers (Niagara JACE 8000, Metasys, Honeywell WEBs/Spyder, Desigo PXC, EcoStruxure Building SmartX). More PLC families: MicroLogix 1000/1200/1500, CompactLogix 5480, S7-200, FX2N/FX1N, Twido, Productivity3000.
- **8 new brand guides** (Yaskawa, ABB, Danfoss, Red Lion, Pilz, Tridium/Niagara, Johnson Controls, Honeywell), each with where you'll see it in the US, software, first-day steps, tips, gotchas and networks.
- **New 3D parts:** drives with keypad (LCD alternates Hz and amps), run/stop keys, DC-bus warning label, terminal cover, conduit knockouts and side heatsink fins, on a back plate; HMIs with an original overview screen (status tiles, level bar, alarm banner, buttons) in a door cut-out with a glass glint; safety relays with channel LEDs and rotary dials.
- Library **type filter** (PLCs, remote I/O, drives, HMIs, safety relays, building automation, logic modules) with counts; cards and model pages show the type. The simulator's hardware menu lists only PLCs. 3D panel HUD shows live rpm and amps; its tool row scrolls on phones instead of wrapping off the canvas.
- **Bugs fixed:** going from the simulator to a hardware page could blank 3D labels (a closing view freed the shared label textures the new view had just made; textures are now reference-counted); SVG gradient IDs from React 19.1 `useId` contained characters that can break `url(#…)`; the capstone build task could reject a correct rung if Stop was pressed before 500 rpm (now 100 rpm); one failing e2e check could leave its browser open and starve the rest of the run.

## 0.4.1 — 2026-11-05
- **3D hardware graphics:** molded front face plates, vent slots on every module, Ethernet jacks with blinking link/activity lights, a real top-hat DIN rail profile, printed wire-label cards on module doors, floating name tags on hover/selection.
- **3D viewer:** 3/4, Front, Side and Top camera views with a smooth glide, Reset, "Spread modules" (slices slide apart; chassis modules slide half out of their slots), a turn-in animation when a model opens (off with reduced motion), auto-framing on every screen shape.
- **Library UI:** search (e.g. "1756", "S7-1200", "slice I/O"), Current / Mature / Legacy filter, result count, lifted cards with lit thumbnails, front view shown instantly while 3D loads, "At a glance" tiles, previous/next model.
- Reference home leads with a featured hardware-library card. Page titles stay crisp over the circuit-trace decoration on phones.
- Fix: the old generic rack trim (covers, vents) was drawn over library models in the simulator's 3D panel.

## 0.4.0 — 2026-11-05
- **Course expansion:** 29 new lessons (49 total) in 4 levels (Beginner → Intermediate → Advanced → Expert), new Track 11 "Expert Practice", 2 capstones (build start/stop from a blank rung; design the flour batch mixer), Structured Text code blocks, the "Controls Pro" badge and the `build-start-stop` task check.
- **PLC hardware library (3D):** 48 PLC, remote I/O and logic-module families you commonly see in US plants, from 17 brands (Allen-Bradley/Rockwell, Siemens, Schneider/Modicon, Mitsubishi, AutomationDirect, Omron, Emerson/GE, Beckhoff, IDEC, Unitronics, WAGO, Phoenix Contact, Eaton, Keyence, Opto 22, Delta, B&R). Each one has a procedural 3D model (orbit, pinch, tap a module), a flat front view (thumbnails, no-WebGL and "2D only"), where you'll see it in the US, software, what to look at, and its status (current / mature / legacy). Simplified look-alikes: approximate proportions, neutral colors, no logos.
- **Simulator 3D panel uses real-world form factors:** the PLC in the panel now matches your platform (e.g. CompactLogix 5380 for Logix, S7-1200 for TIA, CLICK for AutomationDirect), live from the engine (RUN/FORCE/FAULT and every I/O point). A HUD menu swaps in any library model or the generic rack; "Use in the simulator" on a model page does the same.
- **Brand field guides:** 9 new brands and, for every brand, where you meet it in the US plus the HMIs, drives and networks that usually come with it. Each guide lists its 3D models. Search finds every model.
- Every-feature test fixed for tracks 10 and 11 (exact certificate button names) and extended with brand and hardware-library checks; route gate covers the library and a model page.

## 0.3.0 — 2026-11-05
- **Site moved** with the repo rename: https://caylor-made-technologies.github.io/controls-academy/ (Vite base updated; the old base left a blank page at the new URL for a short time).
- **Bugs found by the new every-feature test and fixed:**
  - Tapping a rung number didn't select the rung (the tap bubbled to the ladder background and cleared it), so rung Delete/Dup/Comment/Move never enabled.
  - Ctrl/⌘+Z stopped working after deleting with the keyboard (focus was lost); undo/redo now work anywhere in the editor.
  - Search opened with focus on the close button instead of the search box.
  - Search box now announced as a combobox; loading skeletons, the hunt timer, meter readout, onboarding steps and 3D legend got proper roles (axe flagged prohibited aria-label use).
  - Each Fault Hunt now has its own URL, so Back and the Troubleshoot tab return to the list.
  - All Framer Motion animations now follow the device's reduced-motion setting.
- **3D upgrade:** rounded hardware, PLC cards with vents, hinged terminal covers and label strips, terminal screws and field wires into the duct, chrome-bezel domed pushbuttons and a mushroom E-stop, rebuilt motor (cooling fins, fan cover grille, terminal box, nameplate, feet, keyed shaft and coupling), door gasket and hinges, conduit, concrete floor with a painted working-clearance box, hover outlines and floating name tags, camera fly-in, warmer key + blue rim lighting.
- **Clear PLC platform labels:** a platform bar on every workbench names the maker, family and software style (e.g. "Allen-Bradley — ControlLogix / CompactLogix — Studio 5000 style") with live examples of this program's addresses and a 5 s timer preset; tap it for a picker grouped by manufacturer (Allen-Bradley, Siemens, Schneider, Mitsubishi, AutomationDirect, Omron, vendor-neutral). The quick select, onboarding and Profile use the same grouping. The 3D rack is labeled in the chosen dialect (CPU shows maker + family; cards show `Local:1:I` / `%I0.0–0.7` / `X0–X7`…; operator station shows the Start button's address) with a HUD platform tag. Labels auto-shrink to fit.
- Resume ("Jump back in") only remembers lessons, the simulator, hunts and reference pages, so visiting Profile no longer loses your place.
- 3D draw calls cut ~20% (instanced PLC trim, one texture for all terminal numbers); ~50k triangles per frame on the default tier.
- **New test:** `tests/e2e/features.mjs` checks every feature (all lessons, tasks, editor tools, skins, forces, import/export/share, all 8 hunts, reference, search, review, profile, certificates, erase/restore, 3D tap, offline PWA). Runs against local or live (`SITE_URL=`).

## 0.2.0 — 2026-11-04
- 3D control panel (Phase 8b start): procedural enclosure, disconnect, fuses, transformer, 24 VDC supply, PLC rack with live LEDs (RUN/FORCE/FAULT, every I/O point), Ethernet switch, contactor whose armature pulls in, overload whose trip flag pops, terminal strip with wire numbers, slotted wire duct, operator station you can press, motor with a turning shaft.
- Tap any part for what it is, how to test it with a meter, safety notes and its lesson. Guided camera tours. X-ray mode shows current flowing in the coil, motor-power and input circuits. Exploded contactor view.
- Quality tiers (auto/low/medium/high/2D only) with PerformanceMonitor, DPR capped at the device's real ratio, on-demand rendering when nothing moves, context-loss fallback. 3D code is lazy-loaded (289 KB gz) and never part of first load.
- Signature UI: power-on intro (once per session), direction-aware page transitions, bus-bar tab indicator, pointer spotlight on cards, drag-to-close sheets, blueprint grid background, scroll-aware header, rung energize flash.
- New 3D gate test (renders, HUD actions, 5× 2D↔3D switches leak no WebGL contexts, zero console warnings). three pinned to 0.182 (r183+ logs a deprecation warning from the renderer loop).

## 0.1.0 — 2026-11-04
- Phase 1: recon of the sibling app → BASELINE, HOW_WE_BEAT_IT, CLAUDE.md.
- Phase 2: Vite/React/TS app shell, Tailwind tokens in the Caylor Made brand, PWA (offline, installable), bottom tabs + desktop rail, dark/light/system, onboarding, ⌘K search, Pages workflow.
- Phase 3: PLC engine — honest scan cycle with single-step pointer, prescan, forces, major/minor faults, 37 instructions incl. timers, counters, compare, math, CPT expressions, SCP / NORM_X / SCALE_X, COP, JSR, MCR, PID. 86 engine tests, 96% coverage.
- Phase 4: touch-first ladder editor (undo/redo, branches, verify, cross-reference, operand sheet with autocomplete, share link, JSON import/export) and the motor start/stop station with hardwired E-stop, overload model and 8 injectable faults.
- Phase 5: 10 brand skins (AB Logix, SLC/MicroLogix, Micro800, Siemens TIA, S7 classic, Modicon, Mitsubishi octal, AutomationDirect, Omron, IEC).
- Phase 6 (partial): 20 lessons across tracks 1–8 with 7 interactive figures, 7 hands-on sim tasks, quizzes, spaced repetition, XP, streaks, 14 badges, track certificates.
- Phase 7 (started): Fault Hunt on the motor station — meter with live-dead-live, stopwatch, safety-scored.
- Reference: 8 brand field guides, instruction reference, 67-term glossary, safety rules, practice tools.
- Quality gate: 122 unit tests; Playwright pass on 12 routes × phone/desktop × dark/light: 0 console errors, axe 0, no horizontal overflow; interaction flows pass.
