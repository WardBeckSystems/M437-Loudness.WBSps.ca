# Test: Loudness

The loudness scope: the peak dBFS and the BS.1770 momentary and short-term LUFS over time.

## Automated test

From a clone of this repository alone: `node test/run.mjs` (it fetches the shell that
[module-interface.json](module-interface.json) names and writes `test/results/`; the guide is "Test a module" in the XTM's
[docs/SDK.md](https://github.com/WardBeckSystems/XTM.WBSps.ca/blob/main/docs/SDK.md#test-a-module)).

Run this command in the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca), where this repo is a
submodule):

```sh
node tools/module-test.mjs Loudness.WBSps.ca
```

The command uses [test/module-test.json](test/module-test.json). It checks these items:

| Check | What it checks |
|---|---|
| Links | Each link in the Markdown and HTML of this repo goes to a file that git tracks, and each `#anchor` to a heading |
| `test/check-lime-line.mjs` | The −18 dBFS lime line: its glow and the hover agree |
| `test/check-time-axis-hit.mjs` | A click on the time labels opens the clock; a click on the module foot does not (normal and tiny phone) |
| `test/check-bs1770.mjs` | The console's meter against ITU-R BS.1770 (997 Hz: −3.01 LKFS one channel, 0.0 both), EBU Tech 3341 cases 1-5 and 9-19 and Tech 3342 cases 1-4 |
| `test/check-lra.mjs` | The LRA history holds max. 5 min, applies the −70 LUFS and the −20 LU gates, and gives the same LRA as a full sort |
| The XTM, headless, on ANALYZERS → LOUDNESS | The model number M437, the name LOUDNESS · ITU-R BS.1770, `.dbfs-canvas-wrapper` (1), `canvas` (1), `.hud-row` (4 or more). No part goes out of its module. No script error |

Exit 0: each part passed or was skipped. A failure shows the reason below the summary table. The screenshot is in the
scratch folder.

This command does not run the Rust tests. Run `cargo test -p wbs-programme` in the Audio Tap. It checks these items:

- The K-weighting has BS.1770's 48 kHz coefficients and reads a full-scale 997 Hz sine at −3.01 LKFS (48 and 44.1 kHz)
- PROGRAMME counts the speech blocks alone with no relative gate
- under 8 % speech the full mix stands in
- a block waits for Whisper
- dialnorm 1 … 31 and AGREE ±2 dB
- Whisper's sound labels are no words

`npx tsc --noEmit -p .` in the XTM checks the types, and `npm run build:wasm` compiles `assembly/`.

## Test by hand

Start the Audio Tap (`http://localhost:8467`) and open the XTM.

1. Open ANALYZERS → LOUDNESS and play a programme. Make sure that the L and R peaks and the LUFS lines scroll.
2. Play 1 kHz at −18 dBFS on both channels. Make sure that momentary and short-term read approx. −18 LUFS.
3. Set the time scale to log, then to linear. Set the capture length (max. 5 minutes). Push CLEAR: the history empties.
4. Put the pointer on the graph. Make sure that the HUD shows the values there.
5. Put the pointer on the time labels below the graph: the cursor is a hand and the title is "Click current time to
   open Master Studio Clock". Put it on the module foot: the cursor is normal, and a click does not open the clock.
6. Push M437 at the top right of LOUDNESS: the chart settings open; push it again: they close. Hold it for 0.6 s: the
   circuit board opens, and its CHART SETTINGS key opens the chart settings.

Last test by hand: no record.

## Links

[.github/workflows/links.yml](.github/workflows/links.yml) checks each Markdown link on each push, on each pull request
and each week (two at a time; a 429 counts as a pass). To check the links to other sites, add `--external` to the
command above.

## Test this repository alone

A clone of this repository is enough: the shared crates come from git. On Linux, first install `libasound2-dev libudev-dev pkg-config`.

```sh
cargo test --locked --manifest-path rust/Cargo.toml
```
