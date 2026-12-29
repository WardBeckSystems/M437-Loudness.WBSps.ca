# Block diagrams: Loudness.WBSps.ca

Written from `blocks.json` by `tools/block_diagrams.py`; do not edit by hand. Solid lines: audio or data. Dotted lines: side chain or control.

## M437 Loudness Scope

Read from: [assembly/integrateLoudness.ts](assembly/integrateLoudness.ts), [assembly/powerToLufs.ts](assembly/powerToLufs.ts), [assembly/kweighting/initialiseBs1770Filters.ts](assembly/kweighting/initialiseBs1770Filters.ts), [web/dsp/k-weighting.ts](web/dsp/k-weighting.ts), [web/dsp/loudness.ts](web/dsp/loudness.ts), [web/dbfs-view.ts](web/dbfs-view.ts), [web/programme.ts](web/programme.ts), [rust/src/run.rs](rust/src/run.rs), [rust/src/gate.rs](rust/src/gate.rs), [rust/src/kweight.rs](rust/src/kweight.rs), [rust/src/lib.rs](rust/src/lib.rs)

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

| Block | Role | What it does | Parameters |
|---|---|---|---|
| PICKED SOURCE | input | The flow or source the page meters | – |
| PEAK DETECTORS | detector | XTM page engine: sample peak of L, R, L+R and L-R, and 4x true peak of L and R | – |
| PHASE CORRELATION | detector | XTM page engine: L and R correlation | – |
| K-WEIGHTING | filter | BS.1770 high shelf (1682 Hz, +4 dB) and high pass (38 Hz) on L and R | – |
| BLOCK MEAN SQUARE | detector | Mean square of each audio block, L and R | – |
| MOMENTARY M | detector | One pole 400 ms; LUFS = -0.691 + 10 log10(L + R) | – |
| SHORT TERM S | detector | One pole 3 s | – |
| INTEGRATED I | detector | Mean energy of the blocks over -70 LUFS (absolute gate only in this page code) | – |
| LOUDNESS RANGE | detector | S every 100 ms, up to 5 minutes; relative gate -20 LU; 95th minus 10th percentile | – |
| STRIP CHART | meter | Peak and LUFS traces over time | – |
| TAP K-WEIGHTING | filter | Audio Tap: the same two BS.1770 stages on every channel of the flow | – |
| 400 MS BLOCKS | detector | Every 100 ms; 6 channels: LFE out, surrounds x 1.41, and a Lo/Ro downmix at -3 dB | – |
| 16 KHZ MONO | processor | Mean of all channels, resampled and cut into phrases | – |
| SPEECH DETECTOR | detector | Whisper tiny.en, 2 threads; a phrase with words counts as speech | – |
| DIALOGUE GATE | detector | A/85: blocks wait 12 s; over -70 LKFS; speech blocks only, or all when speech is under 8 % | – |
| DIALNORM CHECK | control | Agrees when dialnorm (1 to 31) is within 2 dB of PROGRAMME | – |
| PROGRAMME TRACE | meter | PROGRAMME each second (5 minutes), speech marks, over the chart | – |

## M437 VU Loudness VU

Read from: [web/dbfs-view.ts](web/dbfs-view.ts), [web/dbfs/vu-align.ts](web/dbfs/vu-align.ts), [web/dbfs/render.ts](web/dbfs/render.ts)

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

| Block | Role | What it does | Parameters |
|---|---|---|---|
| LOUDNESS SCALE | control | The chart's 0 VU height (follows the DR knob) sets where the needles' 0 VU sits | – |
| REFERENCE GAIN | gain | XTM page engine: reference level to 0 VU (digital -18 dBFS or analogue +4) | – |
| RECTIFIER | detector | Absolute value of L and R, scaled by 8.8458 | – |
| VU BALLISTICS | filter | Second order low pass, default 2.16 Hz, damping 0.815; needle held within -0.03 to 1.15 | – |
| L AND R VU | meter | Two vertical VU meters beside the loudness chart | – |
