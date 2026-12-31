# M437-Loudness.WBSps.ca

<!-- made:blocks -->
## Block diagrams

Solid lines: audio or data. Dotted lines: side chain or control. What each block does: [BLOCKS.md](BLOCKS.md).

### M437 Loudness Scope

```mermaid
flowchart LR
    M437__input(["PICKED SOURCE"])
    M437__peak>"PEAK DETECTORS"]
    M437__phase>"PHASE CORRELATION"]
    M437__weighting["K-WEIGHTING"]
    M437__mean_square>"BLOCK MEAN SQUARE"]
    M437__momentary>"MOMENTARY M"]
    M437__short_term>"SHORT TERM S"]
    M437__integrated>"INTEGRATED I"]
    M437__range>"LOUDNESS RANGE"]
    M437__chart>"STRIP CHART"]
    M437__tap_weighting["TAP K-WEIGHTING"]
    M437__tap_blocks>"400 MS BLOCKS"]
    M437__speech_feed["16 KHZ MONO"]
    M437__whisper>"SPEECH DETECTOR"]
    M437__dialogue_gate>"DIALOGUE GATE"]
    M437__dialnorm[["DIALNORM CHECK"]]
    M437__programme>"PROGRAMME TRACE"]
    M437__input --> M437__peak
    M437__input --> M437__phase
    M437__input --> M437__weighting
    M437__weighting --> M437__mean_square
    M437__mean_square --> M437__momentary
    M437__mean_square --> M437__short_term
    M437__mean_square --> M437__integrated
    M437__short_term --> M437__range
    M437__peak --> M437__chart
    M437__phase --> M437__chart
    M437__momentary --> M437__chart
    M437__short_term --> M437__chart
    M437__integrated --> M437__chart
    M437__range --> M437__chart
    M437__input --> M437__tap_weighting
    M437__tap_weighting --> M437__tap_blocks
    M437__tap_blocks --> M437__dialogue_gate
    M437__input --> M437__speech_feed
    M437__speech_feed --> M437__whisper
    M437__whisper -.-> M437__dialogue_gate
    M437__dialogue_gate -.-> M437__dialnorm
    M437__dialogue_gate --> M437__programme
```

### M437 VU Loudness VU

```mermaid
flowchart LR
    M437_VU__scale[["LOUDNESS SCALE"]]
    M437_VU__calibration[/"REFERENCE GAIN"\]
    M437_VU__rectifier>"RECTIFIER"]
    M437_VU__ballistics["VU BALLISTICS"]
    M437_VU__needles>"L AND R VU"]
    M437__input --> M437_VU__calibration
    M437_VU__calibration --> M437_VU__rectifier
    M437_VU__rectifier --> M437_VU__ballistics
    M437_VU__ballistics --> M437_VU__needles
    M437_VU__scale -.-> M437_VU__needles
    M437__input["M437 · PICKED SOURCE"]:::outside
    classDef outside stroke-dasharray: 4 4
```

<!-- /made:blocks -->

<!-- made:top -->
| Module | What it does | Live module | Archive document | Core code |
|---|---|---|---|---|
| **M437 Loudness Scope** | PEAK LEVEL AND LOUDNESS OVER TIME | [#loudness](https://xtm.wbsps.ca/#loudness) | new module | [assembly](https://github.com/WardBeckSystems/M437-Loudness.WBSps.ca/tree/main/assembly) |
| **M437 Loudness VU** | LEFT AND RIGHT VU BESIDE THE SCALE | [#loudness](https://xtm.wbsps.ca/#loudness) | new module | [assembly](https://github.com/WardBeckSystems/M405-VU.WBSps.ca/tree/main/assembly) |
<!-- /made:top -->

The **M437** loudness meter of the Ward-Beck XTM: how loud a sound is to the ear, drawn over time. It holds:

- The ITU-R BS.1770 loudness with the windows of EBU R128 (Tech 3341 and 3342): momentary (400 ms), short-term (3 s),
  gated integrated and loudness range, in JavaScript (`web/dsp/`). `assembly/` holds the K-weighting and smoothed
  momentary and short-term integrators for WebAssembly; the console no longer shows their values.
- The PROGRAMME loudness of ATSC (Advanced Television Systems Committee) A/85, a plugin of the Audio Tap (`rust/`,
  crate `wbs-programme`).
- The loudness scope of the XTM: a strip chart of the peak dBFS and the LUFS over time (`web/`).

The XTM shows the scope under **ANALYZERS → LOUDNESS**. The browser measures the momentary, short-term
and integrated LUFS. The Audio Tap measures only the PROGRAMME loudness (see below).

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

### M437 Loudness Scope

#### What it is for

The M437 draws the level and the loudness of the programme over time. Use it to line up with other equipment, to keep a programme at its loudness target and to see where a peak came from.

#### How it works

The page measures the sound that the console meters and draws it from left to right on a scale of −60 to +6 dBFS. The newest sound is at one edge, and the past moves away. Next to the channels, it draws the loudness in three speeds: M over 400 ms, S over 3 s and I over the full programme since CLEAR. The lime line at −18 dBFS is 0 VU. The two parts, SCALE and LOUDNESS, are one instrument.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **SCALE** | Shows the marks from −60 to +6 dBFS in steps of 6 dB, with words at the important levels: SUM MAX, PEAK, 0 VU and BROADCAST. |
| 2 | **Chart** | On the wide LOUDNESS module, beside SCALE. Shows the traces of CH A, CH B, L + R, L − R, M, S and I over time. The orange zone is the VU RANGE of the POD-22. Turn the wheel over the lime line to change the time, from 10 s to 5 min. It starts at 60 s. |
| 3 | **Trace boxes** | In the window of readings on the chart. Show or hide each trace: CH A, CH B, L + R, L − R, M, S and I. |
| 4 | **LRA, MAX and CLIPS** | In the window of readings on the chart. Show the loudness range, the highest level and the number of clips. |
| 5 | **Dock key** | In the window of readings on the chart. Puts the window of readings at the side of the chart or lets it float. Drag its top bar to move it. |
| 6 | **Clock** | On the wide LOUDNESS module, beside SCALE. Shows the time of the newest sound. Push it to open a clock over the full screen. |
| 7 | **M437 key** | At the top right of the wide LOUDNESS module. Opens and closes the settings of the chart. |
| 8 | **TIME SCALE** | In the settings: push the M437 at the top right of the chart. Selects how the time runs across the chart: LOG, SUPER LOG, LINEAR or SAMPLES. It starts at LOG, which gives the newest sound more room. |
| 9 | **LENGTH** | In the settings: push the M437 at the top right of the chart. Sets how many seconds the chart shows. |
| 10 | **CLEAR** | In the settings: push the M437 at the top right of the chart. Empties the chart and starts I again. |
| 11 | **LOG WARP** | In the settings: push the M437 at the top right of the chart. Sets how strongly LOG stretches the newest sound. |
| 12 | **SPEED** | In the settings: push the M437 at the top right of the chart. Sets how often the chart takes a new column. A higher speed shows more detail and needs more of the computer. |
| 13 | **FADE** | In the settings: push the M437 at the top right of the chart. Turns the fade of the older sound on or off, with a knob for its amount. |
| 14 | **STANDARD** | In the settings: push the M437 at the top right of the chart. Selects the target. ATSC A/85 is −24 LKFS ±2 with a peak limit of −2 dBTP. EBU R128 is −23 LUFS with a peak limit of −1 dBTP. It starts at ATSC A/85. |
| 15 | **CHART** | In the settings: push the M437 at the top right of the chart. Turns parts of the chart on and off: PHASE PLOT, CEILING, FLOATING and CROSSHAIR. |
| 16 | **TELEMETRY** | In the settings: push the M437 at the top right of the chart. Saves the measurements: EXPORT CSV, TRANSIENT LOG and HOURLY. |

#### How to measure the loudness of a programme

1. Hold the key of INPUT 1 to open the list of inputs.
2. Pick the source that you want to see.
3. Push the M437 key to open the settings.
4. Select your target at STANDARD.
5. Push CLEAR at the moment when the programme starts.
6. Close the settings and play the programme to its end.
7. Read the trace I at the end.

**Result:** I is the loudness of the full programme. It must be at the target of the STANDARD.

#### How to line up with a tone

1. Ask the sender for a steady tone at the line-up level.
2. Hold the key of INPUT 1 and pick the feed.
3. Look at the traces of CH A and CH B on the Chart.
4. Turn the gain of the feed until both traces lie on the lime line.

**Result:** The tone is at −18 dBFS, which is 0 VU on the meters of the console.

#### How to find where a clip came from

1. Look at CLIPS after the programme.
2. Turn the wheel over the lime line until the full time shows.
3. Look for a peak that touches the top of the scale.

**Result:** The place on the Chart gives the time of the clip.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The traces lie at the bottom of the chart. | No input is selected, or the source is silent. | Hold the key of INPUT 1 and pick a source that plays. |
| I does not agree with the loudness of the programme. | I counts all sound since the last CLEAR, also the line-up tone. | Push CLEAR when the programme starts. |
| I does not move during a quiet part. | The measurement leaves out silence and very quiet sound. | This is correct for the standard. Wait for the programme. |

#### Good to know

- LKFS and LUFS are two names for the same unit of loudness.
- A caption of the M5040C also shows on the chart, at the time when it was said.

### M437 Loudness VU

#### What it is for

This part of the M437 has two upright VU meters, LEFT and RIGHT, and the two DR keys. Use it when the bucket stands alone on the screen and the large dials do not show.

#### How it works

The meters show the same metered sound as the dials above the buckets. 0 VU is −18 dBFS. DR adds gain in front of the meters only: the sound does not change. The part shows in the APK.audio look, or when the bucket is alone on the screen.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **LEFT and RIGHT** | Show the level of the left and of the right channel in VU. |
| 2 | **DR ▲ and ▼** | Make the meters more or less sensitive in steps of 1 dB, or 6 dB with Shift. The range is −50 to +30 dB. |
| 3 | **DR value** | Shows the gain that DR adds, in dB. At 0 the meters show the true level. |

#### How to read a quiet source

1. Hold the key of INPUT 1 to open the list of inputs.
2. Pick the source that you want to see.
3. Push DR ▲ until the needles stand in the middle of the scale.
4. Subtract the DR value from the level that the needles show.

**Result:** You know the true level of the quiet source.

#### How to go back to the true level

1. Look at the DR value.
2. Push DR ▲ or ▼ until the DR value is 0.

**Result:** 0 VU is −18 dBFS again.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The needles stand too high, but the sound is quiet. | DR adds gain to the meters. | Push DR ▼ until the DR value is 0. |
| You do not find this part in the bucket. | It shows only in the APK.audio look, or when the bucket is alone. | Read the M405 dials above the buckets instead. |
<!-- /made:manual -->

## Front

<!-- made:front -->
<img src="docs/front.png" alt="The front of the M437 Loudness Scope" height="420">
<img src="docs/front-m437-vu.png" alt="The front of the M437 Loudness VU" height="420">
<!-- /made:front -->

## In its bucket

<!-- made:bucket -->
<img src="docs/bucket.png" alt="The whole bucket: LOUDNESS in the XTM" width="100%">
<!-- /made:bucket -->

## Its board

<!-- made:board -->
Hold the model number M437 for 0.6 s: the board opens.

<img src="docs/pcb.png" alt="The board: IN, GUIDE, CIRCUIT, SETTINGS, OUT" width="100%">
<!-- /made:board -->

## How to use

<!-- made:use -->
Open the XTM at [#loudness](https://xtm.wbsps.ca/#loudness).

**M437 Loudness Scope**

1. HOLD input key 1 to open the list.
2. PICK a source with sound.
3. HOLD the pointer on the chart for values.
4. PUSH M437 to open the chart settings.
5. PUSH the clock for the full screen clock.
6. WATCH the LOUDNESS trace rise with the sound.

**M437 Loudness VU**

1. HOLD input key 4 to open the list.
2. PICK the first POD-33 in the list.
3. TURN LEVEL on that POD-33 to −18.
4. WATCH both VU needles stop at 0.
<!-- /made:use -->

The steps are in [module.json](module.json). Play a sound into the console, then read the
chart: the level traces show peaks (dBFS), and M, S and I show the loudness (LUFS). M is the last 0.4 s, S the last 3 s, and
I the whole programme since CLEAR, gated to BS.1770. STANDARD in the chart settings sets the target line, the true peak limit
line and the unit: ATSC A/85 (−24 LKFS ±2, −2 dBTP; the start) or EBU R128 (−23 LUFS, −1 dBTP). The console meters two
channels; the LRA holds the last 5 minutes.

## Controls

The tab has three modules: **VU**, **SCALE** and **LOUDNESS**. All three are the M437: the number is top right, the name at
the foot (the SCALE is too narrow for both).

| Control | What it does |
|---|---|
| VU (LEFT, RIGHT) | Two vertical VU meters, one module wide |
| SCALE | The dBFS numbers (6 dB step, +6 … −60) with the industry hints in brackets: SUM MAX, PEAK, 0 VU, BROADCAST |
| Graph | The traces: CH A (L), CH B (R), L + R, L − R, momentary M, short-term S, integrated I, and the phase band at the bottom |
| Lime line (−18 dBFS) | Scroll on it to zoom the time (capture length 10 s … 5 min) |
| Orange zone | The VU RANGE of the POD-22. It moves with the DR knob; its lines show while the DR is adjusted |
| HUD | The values of each trace, LRA, MAX and CLIPS. Each checkbox turns its trace on or off. Drag it by its header. The dock key docks it |
| Clock at the foot (the NOW key) | Opens the master clock |
| M437 (top right of LOUDNESS) | A push opens and closes the chart settings. A hold (0.6 s) opens the circuit board, as on each module; its CHART SETTINGS key opens the same settings |
| Maple leaf | A time receipt: an NTP answer from the Tap's chrony (red NRC, blue other server, grey unsynced) or, with no Tap, a COARSE HTTP Date check (grey). A hover shows it; a click pins the receipt card |
| Green "N" | A Nielsen watermark that the Tap found. A hover shows it; a click pins its card |
| Words on dark strips | The closed captions of the M5040C ([ANC](https://github.com/WardBeckSystems/M5040-ANC.WBSps.ca)), each received as ANC: it fades in at the time when it was said (the yellow time, with a thin line) and moves left with the trace. Where the scale squeezes, a newer row takes the place of an older one; hold the pointer on a thin line to read it. The drawer's "Closed Captions (ANC)" turns them off |

In the settings drawer:

| Control | What it does |
|---|---|
| LOG / SUPER LOG / LINEAR / SAMPLES | The time scale. SAMPLES shows the audio samples, triggered on a rising zero crossing of CH A |
| Log warp | The beta of the log time scale |
| Capture length | 10 s … 5 min (no analyzer keeps more than 5 minutes) |
| Capture speed | 60 … 960 FPS of history |
| CLEAR | Empties the history and resets the integrated loudness and the LRA |
| Fade, 0 dBFS line, hover HUD, dock, cursor line, phase | Display options |

## Ins and outs

<!-- made:io -->
In: audio; out: nothing.

It runs in the page of the XTM: no engine in the Audio Tap, so no MXL flow of its own.
<!-- /made:io -->

## API

The scope reads the XTM's meter frames, the NTP service, the BPM feed (`src/app/bpm-feed.ts`), the watermark feed
(`src/app/watermark-feed.ts`) and its own Tap API, `/api/programme` (below).

## Hooks and handles

<!-- made:hooks -->
### DSP and engine

Crate [`wbs-programme`](https://github.com/WardBeckSystems/M437-Loudness.WBSps.ca/tree/main/rust/src)

<details>
<summary>28 public items</summary>

| Public item | What it does |
|---|---|
| `const ABSOLUTE_GATE_MEAN_SQUARE: f64 = 1.172_465_3e-7` (`gate`) | The absolute gate: the mean square of −70 LKFS, 10^((−70 + 0.691) / 10): LKFS carries the −0.691 decibels offset. |
| `const SPEECH_SHARE_MINIMUM: f64 = 0.08` (`gate`) | The share of speech under which the full mix stands in (A/85 5.2.5). |
| `const AGREE_DECIBELS: f64 = 2.0` (`gate`) | The tolerance between dialnorm and the reading, decibels (A/85 section 6, 7.1). |
| `const SETTLE_SECONDS: f64 = 12.0` (`gate`) | How long a block waits for Whisper, seconds: the longest phrase (5 s), Whisper's time, and some to spare. |
| `const KEEP_SECONDS: f64 = 300.0` (`gate`) | How far back the marks and the history go, seconds (the chart's 5 minutes; the analysers hold no more). |
| `fn lkfs(mean_square: f64) -> f64` (`gate`) | LKFS of a mean square. |
| `fn dialnorm_for(lkfs: f64) -> Option<u8>` (`gate`) | The dialnorm of a loudness: its whole number below full scale, 1 … 31 (ATSC A/52 5.4.2.8). |
| `fn agrees(dialnorm: u8, lkfs: f64) -> Option<bool>` (`gate`) | Tells if `dialnorm` agrees with `lkfs` within ±2 decibels. |
| `struct Reading` (`gate`) | The reading. |
| `struct Programme` (`gate`) | The sums of one programme. |
| `fn block(&mut self, end_time: f64, mean_square: f64)` (`gate`, `Programme`) | Takes a 400 millisecond block that ends at `end_time`. |
| `fn block_with(&mut self, end_time: f64, mean_square: f64, downmix_mean_square: Option<f64>)` (`gate`, `Programme`) | Takes a 400 millisecond block that ends at `end_time`, with its Lo/Ro downmix's mean square (5.1 flows). |
| `fn words(&mut self, at: f64, end: f64)` (`gate`, `Programme`) | Takes a phrase that Whisper heard as words. |
| `fn settle(&mut self, now: f64)` (`gate`, `Programme`) | Counts the blocks older than SETTLE_SECONDS at `now`, and lets the old marks go. |
| `fn reading(&self) -> Reading` (`gate`, `Programme`) | Gives the reading now. |
| `struct Biquad` (`kweight`) | One biquad: its coefficients and its state (direct form I). |
| `fn step(&mut self, input: f64) -> f64` (`kweight`, `Biquad`) | Filters one sample. |
| `fn weighting_filters(rate: f64) -> [Biquad; 2]` (`kweight`) | The two stages of the K-weighting at `rate` hertz. |
| `fn weight(channel: usize, channel_count: usize) -> f64` (`kweight`) | The weight of channel `channel` of `channel_count` (BS.1770 table 3): 5.1 = L R C LFE (Low-Frequency Effects) Ls Rs, the LFE left out, the surrounds +1.5 decibels. |
| `fn plug()` | Plugs it in and starts its reader. |
| `struct Measure` | The measure of samples: K-weighted 400 millisecond blocks (75 % overlap) and 16 kHz mono phrases. |
| `fn new(rate: u32, channels: usize) -> Measure` (`Measure`) | – |
| `fn push(&mut self, block: &[Vec<f32>], at: f64) -> (Vec<Block>, Vec<Phrase>)` (`Measure`) | Takes `block` (one `Vec` per channel) whose last sample is at `at` (unix seconds). |
| `fn has_words(text: &str) -> bool` | Tells if Whisper's text has words: its sound labels in brackets or parentheses are none. |
| `const DIALNORM_DEFAULT: u8 = 24` | The dialnorm of a new Tap: 24, A/85's Target Loudness of −24 LKFS (A/85 section 6). |
| `fn meter(&mut self, flow: &str) -> &mut Meter` (`State`) | The meter of `flow`, made on the first ask. |
| `fn status(flow: Option<&str>) -> Value` | GET /api/programme[?flow=]. |
| `fn post(body: &Map<String, Value>) -> Result<Value, String>` | POST /api/programme. |

</details>

### Face

<details>
<summary>140 exports</summary>

| Export | File | What it is |
|---|---|---|
| `hoverCaption(horizontal, vertical)` | [web/dbfs/caption-marks.ts](web/dbfs/caption-marks.ts) | Sets the row below the pointer at (x, y), and tells if there is one. |
| `drawCaptionMarks(view, drawing, layout, nowMilliseconds)` | [web/dbfs/caption-marks.ts](web/dbfs/caption-marks.ts) | Draws the received caption rows. |
| `bindCaptureControls(view)` | [web/dbfs/capture-controls.ts](web/dbfs/capture-controls.ts) | Connects the time-scale keys, the length and speed sliders and CLEAR. |
| `const CAPTURE_STEPS` | [web/dbfs/capture-steps.ts](web/dbfs/capture-steps.ts) | The steps of the capture length, 10 s … 5 minimum. |
| `const SPEED_STEPS` | [web/dbfs/capture-steps.ts](web/dbfs/capture-steps.ts) | The steps of the capture speed (60, 120, 240, 480, 960 FPS (frames per second)). |
| `sliderToSeconds(sliderValue)` | [web/dbfs/capture-steps.ts](web/dbfs/capture-steps.ts) | Gives the capture length in seconds for a slider position. |
| `secondsToSlider(seconds)` | [web/dbfs/capture-steps.ts](web/dbfs/capture-steps.ts) | Gives the slider position nearest to a capture length in seconds. |
| `formatDuration(seconds)` | [web/dbfs/capture-steps.ts](web/dbfs/capture-steps.ts) | Gives the label of a capture length (for example '1 minimum 30'). |
| `bindDisplayOptions(view)` | [web/dbfs/display-options.ts](web/dbfs/display-options.ts) | Connects each display option. |
| `sampleCurve(view, layout, traceWindow, history, historyNormalised, out)` | [web/dbfs/draw-curve.ts](web/dbfs/draw-curve.ts) | Samples one history trace: one y for each fixed pixel column, from rightEdge (c = 0) to the left (c = columnCount). |
| `drawCurve(view, drawing, layout, traceWindow, history, strokeColour, fillColour, lineWidth, doFill, _fadeChannels, historyNormalised)` | [web/dbfs/draw-curve.ts](web/dbfs/draw-curve.ts) | Draws one history trace on a 2D context, one point for each fixed pixel column (sampleCurve), with an optional fill to the floor. |
| `glScope(view)` | [web/dbfs/gl-traces.ts](web/dbfs/gl-traces.ts) | Gives the GPU state of the scope, or null for the 2D path. |
| `glShow(scope, on)` | [web/dbfs/gl-traces.ts](web/dbfs/gl-traces.ts) | Shows or hides the stacked layers (a DOM (Document Object Model) write only on a change). |
| `glBegin(scope, layout)` | [web/dbfs/gl-traces.ts](web/dbfs/gl-traces.ts) | Starts the GPU layer of W × H device pixels (cleared to transparent). |
| `glUnder(scope, view, layout, spanSeconds, beta, logBetaDenominator)` | [web/dbfs/gl-traces.ts](web/dbfs/gl-traces.ts) | Draws the under layer when its key changed: the translucent background and the time axis, drawn on the off-screen copy and then copied once into the page. |
| `glCurve(scope, view, layout, traceWindow, history, stroke, fill, lineWidth, doFill, historyNormalised)` | [web/dbfs/gl-traces.ts](web/dbfs/gl-traces.ts) | Draws one history trace on the GPU: the line, then the fill to the floor, as drawCurve does on a 2D context. |
| `glPhase(scope, view, layout, traceWindow, mc)` | [web/dbfs/gl-traces.ts](web/dbfs/gl-traces.ts) | Draws the phase plot on the GPU: the band, its dashed guide lines, the trace's line and its solid fill from 0° up. |
| `drawGraph(view, layout, direct)` | [web/dbfs/graph.ts](web/dbfs/graph.ts) | Draws the graph layer and gives the context it drew on: the shown canvas itself on the GPU (Graphics Processing Unit) path when `direct` (no text to draw in … |
| `const LIME_DECIBELS` | [web/dbfs/grid-levels.ts](web/dbfs/grid-levels.ts) | The level of the lime line: −18 dBFS (0 VU (Volume Unit)). |
| `const GRID_LEVELS` | [web/dbfs/grid-levels.ts](web/dbfs/grid-levels.ts) | The grid levels: a standard 6 decibels step, +6 … −60. |
| `standardLevels(standard)` | [web/dbfs/grid-levels.ts](web/dbfs/grid-levels.ts) | Gives the target line and the true peak limit line of a loudness standard. |
| `hintOf(level)` | [web/dbfs/grid-levels.ts](web/dbfs/grid-levels.ts) | Gives the industry hint of a level in brackets ("(BROADCAST)", "(0 VU)" …), or '' for a plain number. |
| `activeGridLevels(view)` | [web/dbfs/grid-levels.ts](web/dbfs/grid-levels.ts) | Gives the levels that show. |
| `allocateHistories(view, size)` | [web/dbfs/history.ts](web/dbfs/history.ts) | Makes each history ring buffer again with n entries (levels at −60, phase at +1). |
| `resizeBuffer(view, newSize)` | [web/dbfs/history.ts](web/dbfs/history.ts) | Changes the size of the ring buffers and empties them. |
| `clearHistory(view)` | [web/dbfs/history.ts](web/dbfs/history.ts) | Empties the history, the envelopes, the maxima and the clip counts. |
| `pushSample(view, leftDecibels, rightDecibels, momentaryLoudness, shortTermLoudness, phase, sumDecibels, differenceDecibels, integratedLoudness)` | [web/dbfs/history.ts](web/dbfs/history.ts) | Adds the current levels to the history at the capture speed, with a peak envelope on each trace. |
| `bindHudDrag(view, container)` | [web/dbfs/hud-drag.ts](web/dbfs/hud-drag.ts) | Lets a pointer or a finger drag the HUD by its header, kept in the wrapper. |
| `updateHudReadout(view, live, bufferLength)` | [web/dbfs/hud-readout.ts](web/dbfs/hud-readout.ts) | Writes the newest values into the HUD rows, the time scale (or the signal-loss warning) and the clip count. |
| `drawSignalLossWarning(view, drawing, layout, now)` | [web/dbfs/hud-readout.ts](web/dbfs/hud-readout.ts) | Draws the flashing warning on the scope after 10 s without a signal. |
| `const TRACE_TOGGLES` | [web/dbfs/hud-toggles.ts](web/dbfs/hud-toggles.ts) | Each trace flag, its localStorage key and the id of its drawer checkbox. |
| `queryHudElements(view, container)` | [web/dbfs/hud-toggles.ts](web/dbfs/hud-toggles.ts) | Keeps the HUD's readouts, checkboxes and rows on the view. |
| `updateTraceToggles(view)` | [web/dbfs/hud-toggles.ts](web/dbfs/hud-toggles.ts) | Sets the HUD checkboxes, the dim HUD rows and the drawer checkboxes from the trace flags. |
| `bindHudTraceToggles(view)` | [web/dbfs/hud-toggles.ts](web/dbfs/hud-toggles.ts) | Connects the HUD checkboxes: a change sets the trace, saves it and syncs each checkbox. |
| `bindDrawerTraceToggles(view)` | [web/dbfs/hud-toggles.ts](web/dbfs/hud-toggles.ts) | Connects the drawer's trace checkboxes. |
| `initialiseCanvas(view)` | [web/dbfs/init-canvas.ts](web/dbfs/init-canvas.ts) | Builds the scope's DOM, keeps its elements, and connects each control and input. |
| `cachedLayer(owner, name, key, width, height, build)` | [web/dbfs/layer-cache.ts](web/dbfs/layer-cache.ts) | Gives the layer `name` of `owner`, w × h device pixels, drawn by build when the key changed (or the first time); null when no 2D context can be had. |
| `computeLayout(view)` | [web/dbfs/layout.ts](web/dbfs/layout.ts) | Calculates the geometry of this frame. |
| `drawCursorTrace(view, drawing, layout)` | [web/dbfs/leading-edge.ts](web/dbfs/leading-edge.ts) | Draws the dashed cursor line at the pointer (requirement 5). |
| `drawLeadingDots(view, drawing, layout)` | [web/dbfs/leading-edge.ts](web/dbfs/leading-edge.ts) | Draws a dot for the current value of each trace that is on, at the right edge. |
| `extractLiveLevels(levels)` | [web/dbfs/live-levels.ts](web/dbfs/live-levels.ts) | Gets the live levels from a telemetry frame. |
| `trackSignal(view, levels, live, now)` | [web/dbfs/live-levels.ts](web/dbfs/live-levels.ts) | Records if a signal is present. |
| `const LOUDNESS_STANDARDS` | [web/dbfs/loudness-standards.ts](web/dbfs/loudness-standards.ts) | – |
| `loudnessStandardName(saved)` | [web/dbfs/loudness-standards.ts](web/dbfs/loudness-standards.ts) | Gives the standard's name for a saved text; A/85 when it is none (the scope's −24 broadcast line). |
| `zeroVuDbfs()` | [web/dbfs/loudness-zone.ts](web/dbfs/loudness-zone.ts) | Gives 0 VU in dBFS from the DR's reading (−18 when the model is not ready). |
| `drawLoudnessZone(drawing, layout, mc)` | [web/dbfs/loudness-zone.ts](web/dbfs/loudness-zone.ts) | Draws the orange zone, and its threshold lines while the DR is adjusted. |
| `const MARK_PARTS` | [web/dbfs/mark-parts.ts](web/dbfs/mark-parts.ts) | Each part: its key, its row's name, its tooltip. |
| `const markOn` | [web/dbfs/mark-parts.ts](web/dbfs/mark-parts.ts) | True while a part is drawn. |
| `const markRowsHtml` | [web/dbfs/mark-parts.ts](web/dbfs/mark-parts.ts) | The HUD rows of ON THE CHART. |
| `bindMarkParts(container)` | [web/dbfs/mark-parts.ts](web/dbfs/mark-parts.ts) | Binds the rows' checkboxes in `container`; they follow the look (wireframe has its own ticks). |
| `showMark(part, text)` | [web/dbfs/mark-parts.ts](web/dbfs/mark-parts.ts) | Writes a part's value in its row (only when it changed). |
| `drawMinuteMarkers(view, drawing, layout, nowMilliseconds)` | [web/dbfs/minute-markers.ts](web/dbfs/minute-markers.ts) | Draws a vertical line with sparkles at each minute (:00 s) on the timeline. |
| `hoverMosMark(horizontal, vertical)` | [web/dbfs/mos-marks.ts](web/dbfs/mos-marks.ts) | Gives the mark at (x, y) and sets it as the hovered one, or null. |
| `drawMosMarks(view, context, layout, nowMilliseconds)` | [web/dbfs/mos-marks.ts](web/dbfs/mos-marks.ts) | Draws a flag and a line for each MOS event in the chart's span. |
| `drawNtpDots(view, drawing, layout, nowMilliseconds)` | [web/dbfs/ntp-dots.ts](web/dbfs/ntp-dots.ts) | Draws a maple leaf on the timeline at each time receipt, and records each leaf for the hit test. |
| `class NtpReceiptCardController` | [web/dbfs/ntp-receipt-card.ts](web/dbfs/ntp-receipt-card.ts) | Controls the NTP receipt card on the scope (floating or pinned). |
| `const ntpReceiptCard` | [web/dbfs/ntp-receipt-card.ts](web/dbfs/ntp-receipt-card.ts) | The one NTP receipt card of the scope. |
| `createDarkPalette()` | [web/dbfs/palette-dark.ts](web/dbfs/palette-dark.ts) | Gives a new copy of the dark palette. |
| `const PAL_MC_DARK` | [web/dbfs/palette-mccurdy-dark.ts](web/dbfs/palette-mccurdy-dark.ts) | The McCurdy dark colours. |
| `const PAL_MC` | [web/dbfs/palette-mccurdy.ts](web/dbfs/palette-mccurdy.ts) | The McCurdy light colours. |
| `const PAL_MXL` | [web/dbfs/palette-mxl.ts](web/dbfs/palette-mxl.ts) | The MXL colours. |
| `const PAL_WBS_CA` | [web/dbfs/palette-wbs-ca.ts](web/dbfs/palette-wbs-ca.ts) | The Ward-Beck.ca colours. |
| `const PAL_WBS_UK` | [web/dbfs/palette-wbs-uk.ts](web/dbfs/palette-wbs-uk.ts) | The British Ward Beck colours. |
| `const wireframeInk` | [web/dbfs/palette-wireframe.ts](web/dbfs/palette-wireframe.ts) | Gives `colour`, or in the line-drawing look (wireframe) the white (or grey) ink that replaces it. |
| `likeInked(colour)` | [web/dbfs/palette-wireframe.ts](web/dbfs/palette-wireframe.ts) | Gives `colour` with its white replaced by Like.audio's ink (html data-like-ink), keeping its opacity; else unchanged. |
| `wireframePalette()` | [web/dbfs/palette-wireframe.ts](web/dbfs/palette-wireframe.ts) | Gives the wireframe palette in Like.audio's ink. |
| `const PAL_WIREFRAME` | [web/dbfs/palette-wireframe.ts](web/dbfs/palette-wireframe.ts) | – |
| `applyThemePalette(view)` | [web/dbfs/palette.ts](web/dbfs/palette.ts) | Sets view.PAL for the page's theme and gives true for a light background. |
| `phaseBand(layout)` | [web/dbfs/phase-plot.ts](web/dbfs/phase-plot.ts) | The geometry of the phase band: its top and bottom y, and the change from degrees to y. |
| `const phaseColour` | [web/dbfs/phase-plot.ts](web/dbfs/phase-plot.ts) | Gives the colour of the phase trace and its scale. |
| `drawPhaseScale(view, drawing, layout, mc)` | [web/dbfs/phase-plot.ts](web/dbfs/phase-plot.ts) | Draws the band, the guide lines and the scale, under the trace. |
| `drawPhaseLabels(view, drawing, layout)` | [web/dbfs/phase-plot.ts](web/dbfs/phase-plot.ts) | Draws the three labels of the phase scale (180° PHASE, 90°, 0°) from a cached sprite. |
| `drawPhaseLabelsOver(view, drawing, layout)` | [web/dbfs/phase-plot.ts](web/dbfs/phase-plot.ts) | Draws the 90° and 0° labels again, on top of the fill. |
| `samplePhase(view, layout, traceWindow, out)` | [web/dbfs/phase-plot.ts](web/dbfs/phase-plot.ts) | Samples the phase trace: one y for each pixel column from rightEdge (c = 0) to leftEdge, written into out (grown when short). |
| `drawPhasePlot(view, drawing, layout, traceWindow, mc)` | [web/dbfs/phase-plot.ts](web/dbfs/phase-plot.ts) | Draws the phase band, its scale and the phase trace with a solid fill, on a 2D context. |
| `bindPointerInput(view, wrapper)` | [web/dbfs/pointer-input.ts](web/dbfs/pointer-input.ts) | Connects the pointer move, click, leave and wheel events of the canvas wrapper. |
| `readingText(lkfs, gated, dialnorm, buildup?, source)` | [web/dbfs/programme-marks.ts](web/dbfs/programme-marks.ts) | Gives the label of the reading: "MASTER PROGRAMME −23.8 `DN` 24", or FULL MIX under 8 % speech. |
| `drawProgrammeMarks(view, drawing, layout, nowMilliseconds)` | [web/dbfs/programme-marks.ts](web/dbfs/programme-marks.ts) | Draws the overlay. |
| `const PYRAMID_LEVELS` | [web/dbfs/pyramid.ts](web/dbfs/pyramid.ts) | The number of pyramid levels (blocks of maximum 16384 samples). |
| `pyramidSources(view)` | [web/dbfs/pyramid.ts](web/dbfs/pyramid.ts) | Gives the history arrays that have a pyramid. |
| `pyramidReset(view)` | [web/dbfs/pyramid.ts](web/dbfs/pyramid.ts) | Makes the pyramids again, empty. |
| `pyramidPush(view)` | [web/dbfs/pyramid.ts](web/dbfs/pyramid.ts) | Adds the sample at v.head to each block level. |
| `rawAt(view, history, position)` | [web/dbfs/pyramid.ts](web/dbfs/pyramid.ts) | Gives the raw sample at the absolute index a (linear interpolation, kept in the buffer). |
| `blockAt(view, history, level, block, useMean)` | [web/dbfs/pyramid.ts](web/dbfs/pyramid.ts) | Gives the value (maximum or mean) of block b at level l, kept in the valid blocks. |
| `levelAt(view, history, level, position, useMean)` | [web/dbfs/pyramid.ts](web/dbfs/pyramid.ts) | Gives level l at the absolute position a (interpolated between the centres of the blocks). |
| `pyramidSample(view, history, position, samplesPerPixel, samplePosition, meanOnly)` | [web/dbfs/pyramid.ts](web/dbfs/pyramid.ts) | Gives a trilinear sample: level f = log2(samples per pixel) + extra blur, mixed between the two nearest levels. position = 0 (newest, right) … 1 (oldest, left). |
| `drawReferenceLines(view, drawing, layout, grid, mc)` | [web/dbfs/reference-lines.ts](web/dbfs/reference-lines.ts) | Draws the solid reference lines and their labels on top of the graph, with low contrast. |
| `renderFrame(view, _model, levels)` | [web/dbfs/render.ts](web/dbfs/render.ts) | Renders one frame of the scope. |
| `drawSampleScope(view, layout)` | [web/dbfs/sample-scope.ts](web/dbfs/sample-scope.ts) | Draws the SAMPLES view from the sample tap, or NO AUDIO. |
| `loadSavedScopeOptions()` | [web/dbfs/saved-options.ts](web/dbfs/saved-options.ts) | Reads the saved options. |
| `withScopeCards(wrapper, load, action)` | [web/dbfs/scope-cards.ts](web/dbfs/scope-cards.ts) | Runs the action on the cards: at once when they are loaded, after the load when it is under way. |
| `drawSparkle(drawing, cx, centreVertical, size, opacity, colour, rot)` | [web/dbfs/sparkle.ts](web/dbfs/sparkle.ts) | Draws a sparkle (✦): a star with four points, at (centre horizontal, centre vertical), with an optional rotation. |
| `const DBFS_TEMPLATE` | [web/dbfs/template.ts](web/dbfs/template.ts) | The scope's HTML. |
| `const TIME_LABEL_PIXELS` | [web/dbfs/time-axis-band.ts](web/dbfs/time-axis-band.ts) | The size of the time labels, in CSS (Cascading Style Sheets) pixels. |
| `const TIME_LABEL_GAP_PIXELS` | [web/dbfs/time-axis-band.ts](web/dbfs/time-axis-band.ts) | The gap between the axis line and the top of the labels, in CSS pixels. |
| `timeAxisBand(paddingTop, plotHeight, pixelRatio)` | [web/dbfs/time-axis-band.ts](web/dbfs/time-axis-band.ts) | Gives the top and the bottom of the band of the time labels, in device pixels. |
| `drawTimeAxis(view, drawing, layout, spanSeconds, beta, logBetaDenominator)` | [web/dbfs/time-axis.ts](web/dbfs/time-axis.ts) | Draws the time axis of the current time scale. |
| `timeAxisKey(view, spanSeconds, beta, logBetaDenominator)` | [web/dbfs/time-axis.ts](web/dbfs/time-axis.ts) | Gives a key of what drawTimeAxis would draw now: the mode, the span and each label. |
| `const TIME_MODE_LINEAR` | [web/dbfs/time-mode-lin.ts](web/dbfs/time-mode-lin.ts) | The LINEAR time scale: 6 ticks at equal distances, with vertical grid lines. |
| `const TIME_MODE_LOG` | [web/dbfs/time-mode-log.ts](web/dbfs/time-mode-log.ts) | The LOGARITHMIC time scale: 6 ticks, no vertical grid lines. |
| `const TIME_MODE_SAMPLES` | [web/dbfs/time-mode-samples.ts](web/dbfs/time-mode-samples.ts) | The SAMPLES time scale. |
| `const TIME_MODE_SUPER_LOG` | [web/dbfs/time-mode-super-log.ts](web/dbfs/time-mode-super-log.ts) | The SUPER TRANSIENT LOG time scale: 6 ticks, no vertical grid lines. |
| `timeModeDescription(mode)` | [web/dbfs/time-modes.ts](web/dbfs/time-modes.ts) | Gives the time scale of a mode. |
| `isWarpedMode(mode)` | [web/dbfs/time-modes.ts](web/dbfs/time-modes.ts) | Gives true when x has the beta log warp ('log' and 'super_log'). |
| `formatTimeOfDay(secondsAgo)` | [web/dbfs/time-modes.ts](web/dbfs/time-modes.ts) | Gives the time of day secondsAgo seconds ago (for example 21:15:30). |
| `const fadeSettings` | [web/dbfs/trace-styles.ts](web/dbfs/trace-styles.ts) | The parts of each fade gradient that fadeGradient made. |
| `computeTraceStyles(view, drawing, layout)` | [web/dbfs/trace-styles.ts](web/dbfs/trace-styles.ts) | Gives the paints of the traces for this frame. |
| `computeTraceWindow(view, layout, spanSeconds, beta, logBetaDenominator)` | [web/dbfs/trace-window.ts](web/dbfs/trace-window.ts) | Gives the window of this frame, or null when fewer than 2 samples show (nothing to draw). |
| `sampleIndexAt(view, layout, traceWindow, horizontal)` | [web/dbfs/trace-window.ts](web/dbfs/trace-window.ts) | Gives the sample position k (0 = the oldest that shows) at screen x, and the warp coordinate u (0 in linear mode). |
| `columnPositions(view, layout, traceWindow)` | [web/dbfs/trace-window.ts](web/dbfs/trace-window.ts) | Gives the column positions of this frame, computed once and read by each trace and by the phase plot. |
| `drawTraces(view, drawing, layout, traceWindow, styles, mc, gl)` | [web/dbfs/traces.ts](web/dbfs/traces.ts) | Draws each trace that is on, from the back to the front: on the GPU (Graphics Processing Unit) when gl is given (gl-traces.ts, XTM.WBSps.ca#113), else on the 2D context. |
| `setDocked(view, docked)` | [web/dbfs/view-settings.ts](web/dbfs/view-settings.ts) | Docks or floats the HUD, saves the choice and updates the dock key. |
| `setBeta(view, beta)` | [web/dbfs/view-settings.ts](web/dbfs/view-settings.ts) | Sets the log warp (beta, minimum 1). |
| `setTimeMode(view, mode)` | [web/dbfs/view-settings.ts](web/dbfs/view-settings.ts) | Sets the time scale and updates its keys. |
| `setCaptureLength(view, seconds)` | [web/dbfs/view-settings.ts](web/dbfs/view-settings.ts) | Sets the capture length (1 s … the maximum.) and updates its slider and label. |
| `handleResize(view, box?)` | [web/dbfs/view-settings.ts](web/dbfs/view-settings.ts) | Sizes the canvases to the scope's box (maximum 2 device pixels for each CSS (Cascading Style Sheets) pixel). |
| `alignVuZero(view, layout)` | [web/dbfs/vu-align.ts](web/dbfs/vu-align.ts) | Gives the VU module the height of 0 VU, in pixels from the top of its panel. |
| `const watermarkCard` | [web/dbfs/watermark-card.ts](web/dbfs/watermark-card.ts) | The one watermark card of the scope. |
| `setHoveredWatermark(detection)` | [web/dbfs/watermark-marks.ts](web/dbfs/watermark-marks.ts) | Sets the hovered detection. |
| `watermarkHit(horizontal, vertical)` | [web/dbfs/watermark-marks.ts](web/dbfs/watermark-marks.ts) | Gives the marker at (x, y), or null. |
| `drawWatermarkMarks(styles, drawing, layout, nowMilliseconds)` | [web/dbfs/watermark-marks.ts](web/dbfs/watermark-marks.ts) | Draws a line and an 'N' flag for each detection in the capture window. |
| `drawZoomOverlay(view, drawing, layout)` | [web/dbfs/zoom-overlay.ts](web/dbfs/zoom-overlay.ts) | Draws the zoom badge for 1.9 s after a zoom, or the scroll hint while the pointer is on the lime line. |
| `class DbfsView` | [web/dbfs-view.ts](web/dbfs-view.ts) | The dBFS and ITU-R BS.1770 / EBU (European Broadcasting Union) R128 loudness scope: a strip chart of the peak dBFS of L and R and the loudness (momentary and … |
| `weightingCoefficients(sampleRate)` | [web/dsp/k-weighting.ts](web/dsp/k-weighting.ts) | Gives the K-weighting coefficients of the two stages for the sample rate. |
| `class WeightingFilter` | [web/dsp/k-weighting.ts](web/dsp/k-weighting.ts) | The K-weighting of one channel: the shelf, then the high pass. |
| `const ABSOLUTE_GATE_LUFS` | [web/dsp/loudness.ts](web/dsp/loudness.ts) | The absolute gate of BS.1770 and of Tech 3342, LUFS: what is not above it is not programme. |
| `const RELATIVE_GATE_LU` | [web/dsp/loudness.ts](web/dsp/loudness.ts) | The relative gate of the integrated loudness, LU below the mean of the blocks above the absolute gate (BS.1770-4). |
| `loudnessOf(meanSquare)` | [web/dsp/loudness.ts](web/dsp/loudness.ts) | Gives the LUFS of a K-weighted mean square (BS.1770 equation 2), −Infinity for silence. |
| `meanSquareOf(loudness)` | [web/dsp/loudness.ts](web/dsp/loudness.ts) | Gives the K-weighted mean square of a LUFS value. |
| `toLufs(meanSquare)` | [web/dsp/loudness.ts](web/dsp/loudness.ts) | Changes a mean square to LUFS, with a floor of −60 LUFS. |
| `class GatedLoudness` | [web/dsp/loudness.ts](web/dsp/loudness.ts) | The gated integrated loudness (BS.1770-4) of the 400 milliseconds gating blocks. |
| `const LRA_HISTORY_MOST` | [web/dsp/loudness.ts](web/dsp/loudness.ts) | The most values in the LRA history: 5 minutes at 10 values each second. |
| `const LRA_RELATIVE_GATE_LU` | [web/dsp/loudness.ts](web/dsp/loudness.ts) | The LRA relative gate (LU below the mean of the history). |
| `class LoudnessRange` | [web/dsp/loudness.ts](web/dsp/loudness.ts) | The loudness range (EBU Tech 3342) of the short-term values of the last 5 minutes: the 95th less the 10th percentile of the values above the absolute gate (−70 … |
| `class LoudnessMeter` | [web/dsp/loudness.ts](web/dsp/loudness.ts) | The loudness of one programme of up to any number of channels, fed with raw samples. |
| `meterLoudness(holder, left, right, sampleRate)` | [web/dsp/loudness.ts](web/dsp/loudness.ts) | Meters one stereo block and gives the values to show. |
| `resetLoudness(holder)` | [web/dsp/loudness.ts](web/dsp/loudness.ts) | Starts the integrated loudness and the LRA again. |
| `const programme` | [web/programme.ts](web/programme.ts) | The one state of the page. |
| `meterName()` | [web/programme.ts](web/programme.ts) | The name of what the meters (and the loudness chart) read now, in capitals, maximum 18 characters: NO INPUT when nothing. |
| `initialiseScopeOptions(context)` | [web/settings/scope-options.ts](web/settings/scope-options.ts) | Connects the scope's CLEAR, the log-warp select and the time-scale select to the dBFS view. |

</details>

`data-*` handles (the code looks for them): `data-dr`, `data-gl`, `data-like-ink`, `data-wm`.
<!-- /made:hooks -->

## Build with it

<!-- made:build -->
In `Cargo.toml`:

```toml
[dependencies]
wbs-programme = { git = "https://github.com/WardBeckSystems/M437-Loudness.WBSps.ca" }
```

The example [docs/example.ts](docs/example.ts):

```ts
// The loudness of 1 s of a 1 kHz tone at -18 dBFS on the left and right channels: -18 LUFS (Loudness Units relative to Full Scale).
// The meter takes raw samples, so it runs with no page and no audio card.
import { LoudnessMeter } from '../web/dsp/loudness.ts';

const sampleRate = 48000;
const tone = Float32Array.from({ length: sampleRate }, (_, index) => 10 ** (-18 / 20) * Math.sin(2 * Math.PI * 1000 * index / sampleRate));
const meter = new LoudnessMeter(sampleRate);
meter.add([tone, tone]);
console.log(meter.integrated().toFixed(1)); // two channels: -18.0
```

Build and test:

```sh
cargo test --manifest-path rust/Cargo.toml

# the face, in the XTM
git clone --recurse-submodules https://github.com/WardBeckSystems/XTM.WBSps.ca && cd XTM.WBSps.ca
npm install && npx vite
```
<!-- /made:build -->

Build it with any TypeScript bundler, in the folder that holds this repo and the XTM's `src/`.

## Reuse it

<!-- made:reuse -->
- **As a crate**: `wbs-programme` depends on no host. Add the Cargo line above to any Rust program.
- **As a face**: the XTM mounts this repo as `SUB MODULE - Loudness.WBSps.ca/`. The face imports the parts that it shares (the module shell, the dot screens) from the `src/` of the XTM, so it runs inside the XTM or a page with that folder. The XTM uses it so (`src/app.ts`):

  ```ts
  import { DbfsView } from '../SUB MODULE - Loudness.WBSps.ca/web/dbfs-view';
  ```
- **Licence**: Apache 2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). Keep the notices. Ward-Beck Systems is a trademark; the licence does not cover the name.
<!-- /made:reuse -->

- **The measurement:** `web/dsp/` (JavaScript) or `assembly/` (AssemblyScript, one function per file). The two give the same
  values. The XTM's `src/` gives only types to `web/dsp/`.
- **The chart:** the `DbfsView` class in `web/dbfs-view.ts`. It needs the XTM's `src/` (the panel kit, the feeds, the themes).

## Test

<!-- made:test -->
The tests and the procedure by hand: [TEST.md](TEST.md). From the XTM's folder:

```sh
node tools/module-test.mjs SUB MODULE - Loudness.WBSps.ca
```
<!-- /made:test -->

## PROGRAMME loudness and dialnorm (ATSC A/85)

ATSC A/85:2026-07 measures long-form content by its dialogue: BS.1770 with the absolute gate of −70 LKFS, **no
relative gate**, and only the blocks in which someone speaks (A/85 5.1.1, 5.2.2, 5.2.4). Under 8 % speech the full mix
stands in (5.2.5). The dialnorm of the AC-3 stream should agree with the reading within ±2 dB (section 6, 7.1). Papers:
[ATSC A/85](https://www.atsc.org/atsc-documents/a85-techniques-for-establishing-and-maintaining-audio-loudness-for-digital-television/),
ATSC A/52:2018 5.4.2.8 (dialnorm, 1 … 31).

The Tap measures it (`rust/`, crate `wbs-programme`, its own process `programme`), because telling speech from music
takes Whisper:

```text
  the flow the XTM meters (POST /api/programme {flow})
    ├► K-weighting, 400 ms blocks (75 % overlap), absolute gate −70 LKFS, no relative gate ──────────────┐
    └► 16 kHz mono ► phrases ► Whisper tiny.en (two threads) ► the phrases with words ──────────────────┤
                                          gate.rs: the blocks in a phrase with words = PROGRAMME ◄──────┘
```

- Whisper's sound labels, such as "(upbeat music)", are no words. Sung words are: the lead vocal is then the anchor.
- A block waits 12 s before it counts, so that Whisper has heard its phrase. The marks and the history hold 5 minutes.
- Lazy: the Tap reads and listens only while a page asked in the last minute; the model goes after two minutes.

On the chart (`web/programme.ts`, `web/dbfs/programme-marks.ts`): a green band at the foot where someone spoke, the
PROGRAMME trace (in the theme's ink), and the dashed dialnorm line at −dialnorm, with its lamp: green when it agrees, red when not, grey
before a reading. The label reads `PROGRAMME −23.8  DN 24`, or `FULL MIX` under 8 % speech; a 5.1 flow adds
`DMX +1.8`.

A 5.1 flow (L R C LFE Ls Rs) is measured in its stereo downmix too (A/85 5.2.7): Lo = L + 0.707 C + 0.707 Ls,
Ro = R + 0.707 C + 0.707 Rs, the A/52 cmixlev and surmixlev of −3 dB that the M429's AC-3 carries, gated by the same
blocks. `buildup` is how much louder the downmix reads: the same sound in phase in L, C and R reads +2.9 dB, the
surrounds alone −4.5 dB.

```text
GET  /api/programme[?flow=]  {flow, state, error, programme, full, speech, gated, blocks, downmix, buildup,
                              dialnorm, dialnorm_from, dialnorm_for, agree, marks: [[start, end] …], history: [[t, lkfs] …], now}
POST /api/programme          {flow?, dialnorm? (1 … 31), clear?: true}
```

Several flows at once: the one the XTM meters (POST `flow`), and each one asked by name (`?flow=`): an M429 Codec Link
in DIALNORM AGILE asks for its input (A/85 7.5). The dialnorm that AGREE checks is the one an M429 sends in AC-3 from
that flow (`dialnorm_from`: `M429 LINK n`), else the one set here (`SET`).

Tried on recordings (2026-12-17): speech heard as words in a voice-over 78 %, a drum kit 0 %, a plucked melody 0 %.
A voice-over cut with a drum kit 8 dB louder, 10 s each, reads PROGRAMME −14.1 against −15.3 for the voice alone (the
full mix −11.6): the phrase that runs into the drums counts whole. Whisper takes about 4–12 % of one core.

The M429 Codec Link writes dialnorm into its AC-3 stream (Codec-Link.WBSps.ca).

## Files

| File | Job |
|---|---|
| `assembly/constants.ts` | The LUFS windows and the LUFS scale |
| `assembly/state.ts` | The mean squares of the LUFS integrators |
| `assembly/integrateLoudness.ts` | Adds one block to the momentary and short-term integrators |
| `assembly/powerToLufs.ts` | Changes a mean square to LUFS |
| `assembly/resetLoudness.ts` | Resets the integrators |
| `assembly/kweighting/constants.ts` | The design values of the K-weighting filters |
| `assembly/kweighting/state.ts` | The filter coefficients and the filter state of each channel |
| `assembly/kweighting/initialiseBs1770Filters.ts` | Calculates the coefficients for a sample rate |
| `assembly/kweighting/weightingShelfLeft.ts`, `weightingShelfRight.ts` | K-weighting stage 1 (the high shelf), L and R |
| `assembly/kweighting/weightingHighPassLeft.ts`, `weightingHighPassRight.ts` | K-weighting stage 2 (the RLB high pass), L and R |
| `web/dsp/k-weighting.ts` | The K-weighting filter in JavaScript |
| `web/dsp/loudness.ts` | The BS.1770 meter: momentary, short-term, gated integrated and LRA |
| `web/dbfs/loudness-standards.ts` | The targets and true peak limits of A/85 and R128 |
| `web/programme.ts` | Reads and writes `/api/programme` for the scope |
| `rust/src/lib.rs`, `plugin.rs`, `run.rs` | The PROGRAMME plugin: the API, the plugin of the Tap, the reader and Whisper |
| `rust/src/kweight.rs`, `gate.rs` | The K-weighting and the speech gate of PROGRAMME |
| `web/dbfs/programme-marks.ts`, `mark-parts.ts` | The PROGRAMME marks and their switches |
| `web/dbfs/gl-traces.ts` | The traces on the GPU (Graphics Processing Unit) |
| `web/dbfs/layer-cache.ts` | Layers that are drawn one time and copied into each frame |
| `web/dbfs/mos-marks.ts` | The MOS (Media Object Server) events on the timeline |
| `web/dbfs/vu-align.ts` | Puts 0 VU of the VU meters level with 0 VU of the scope |
| `web/dbfs/scope-cards.ts` | Loads the NTP card and the watermark card at first use |
| `web/settings/scope-options.ts` | Connects the drawer's CLEAR, log warp and time scale to the view |
| `web/dbfs-view.ts` | The `DbfsView` class: the state of the scope |
| `web/dbfs/init-canvas.ts` | Builds the DOM and connects each control |
| `web/dbfs/template.ts` | The scope's HTML and the HUD card |
| `web/dbfs/history.ts` | The ring buffers: allocation, clear, push at the capture speed |
| `web/dbfs/pyramid.ts` | The anti-shimmer pyramid of the history |
| `web/dbfs/capture-steps.ts` | The steps of the capture length and speed |
| `web/dbfs/saved-options.ts` | The trace and display options in localStorage |
| `web/dbfs/view-settings.ts` | The setters: dock, beta, time scale, capture length, resize |
| `web/dbfs/render.ts` | The render of one frame |
| `web/dbfs/graph.ts` | The off-screen graph layer |
| `web/dbfs/layout.ts` | The geometry of the plot |
| `web/dbfs/grid-levels.ts` | The reference grid levels |
| `web/dbfs/reference-lines.ts` | The reference lines and their labels |
| `web/dbfs/loudness-zone.ts` | The orange loudness zone that follows the DR |
| `web/dbfs/time-axis.ts` | The lower time axis |
| `web/dbfs/time-axis-band.ts` | The band of the time labels: the label font, its gap and the band that a click on the time uses |
| `web/dbfs/time-modes.ts`, `time-mode-spec.ts` | The lookup and the type of a time scale |
| `web/dbfs/time-mode-log.ts`, `time-mode-super-log.ts`, `time-mode-lin.ts`, `time-mode-samples.ts` | One time scale each |
| `web/dbfs/trace-window.ts` | The samples that show and the age-to-x change |
| `web/dbfs/trace-styles.ts` | The paints of the traces (solid or faded) |
| `web/dbfs/traces.ts` | The order of the traces |
| `web/dbfs/draw-curve.ts` | Draws one trace, one point for each pixel column |
| `web/dbfs/phase-plot.ts` | The phase band over time |
| `web/dbfs/sample-scope.ts` | The SAMPLES view |
| `web/dbfs/live-levels.ts` | The live levels of a frame and the signal-loss record |
| `web/dbfs/leading-edge.ts` | The cursor line and the leading dots |
| `web/dbfs/zoom-overlay.ts` | The zoom badge and hint |
| `web/dbfs/minute-markers.ts` | The minute lines and their sparkles |
| `web/dbfs/sparkle.ts` | The sparkle shape |
| `web/dbfs/ntp-dots.ts` | The NTP maple leaves |
| `web/dbfs/ntp-receipt-card.ts` | The NTP receipt card |
| `web/dbfs/watermark-marks.ts` | The Nielsen watermark markers |
| `web/dbfs/caption-marks.ts` | The closed captions over the trace (state: `src/app/captions-feed.ts`) |
| `web/dbfs/watermark-card.ts` | The watermark card |
| `web/dbfs/hud-readout.ts` | The HUD text and the signal-loss warning (its colour: the look's `--dbfs-warn`) |
| `web/dbfs/hud-toggles.ts` | The HUD elements and the trace checkboxes |
| `web/dbfs/hud-drag.ts` | The drag of the HUD |
| `web/dbfs/capture-controls.ts` | The drawer's capture controls |
| `web/dbfs/display-options.ts` | The drawer's display options |
| `web/dbfs/pointer-input.ts` | The pointer events of the canvas |
| `web/dbfs/palette.ts`, `palette-*.ts` | The palette of each theme |
| `web/*.css` | The styles: `dbfs-modules.css`, `hud.css`, `scope-toolbar.css`, `lufs-glow.css` |
| `module.json` | The card of the meter: its model number, its archive module, its core code and its guide |
| `test/module-test.json` | The checks for `tools/module-test.mjs` (see [TEST.md](TEST.md)) |

The XTM compiles `assembly/` with the rest of the meter DSP into one WebAssembly module (`public/meter-dsp.wasm`,
`npm run build:wasm`). This repo is mounted in the XTM as `Loudness.WBSps.ca/`. The engine's shared parts (buffers,
sample rate, calibration, `processBlock`) are in the XTM's `assembly/core/`. The JavaScript in `web/dsp/` runs when the
WebAssembly module is not loaded.

## MIDI (Musical Instrument Digital Interface) 2.0

See [midi/README.md](midi/README.md) and `midi/profile.json`. The profile is a draft and a generator writes it. The profile says that this module has no Tap plugin. The plugin `wbs-programme` is not in the profile.

## Install and deploy

The scope ships with the XTM. The PROGRAMME plugin is part of the Audio Tap (`modules/Loudness.WBSps.ca`). To build
the plugin from the source:

1. Get [Ward-Beck-Audio-Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap).
2. In the Tap, run `git submodule update --init Generators PTP Watermark modules`.
3. Run `cargo build --release`.
4. On Linux, run `linux/install.sh` to install your build as a user service.

The face ships with the XTM. The owner of the site deploys it with `python3 deploy.py` in the XTM.

## Test this repository alone

A clone of this repository is enough: the shared crates come from git. On Linux, first install `libasound2-dev libudev-dev pkg-config`.

```sh
cargo test --locked --manifest-path rust/Cargo.toml
```

## Licence

Licensed under the Apache License 2.0 (see LICENSE and NOTICE). © 2016 Tony Kuzub, contributor and maintainer
(i@like.audio). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
