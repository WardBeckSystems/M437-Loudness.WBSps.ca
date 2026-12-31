/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The dBFS (decibels relative to Full Scale) and loudness scope of the LOUDNESS tab (ANALYZERS → LOUDNESS): the DbfsView class and its state.
 *
 * Why: the user asked for a loudness analyzer of modules (user, 2026-12-06: "the loudness analyzer should be modular
 * now"). This file holds only the view's state and its small methods. The jobs are in ./dbfs/*:
 * - history.ts, pyramid.ts: the ring buffers and the anti-shimmer peak pyramid.
 * - init-canvas.ts and the bind files: the DOM (Document Object Model), the HUD and the settings drawer.
 * - view-settings.ts: the setters (dock, beta, time scale, capture length, resize).
 * - render.ts → graph.ts: the render of each frame, and the off-screen graph layer (time-mode-*, palette-*).
 * Used by: the XTM (Ward-Beck XTM console) src/app.ts, src/app/app-context.ts, src/config/config-*.ts.
 */
import type { LoudnessStandardName } from './dbfs/loudness-standards';
import type { MeterFrameTelemetry, TimeScaleMode } from '../../src/types/telemetry';
import type { XtmModel } from '../../src/models/xtm-model';
import type { VisibleNtpDot, NtpReceipt } from '../../src/time/ntp-types';
import { sliderToSeconds, secondsToSlider, formatDuration } from './dbfs/capture-steps';
import { allocateHistories, resizeBuffer, clearHistory, pushSample } from './dbfs/history';
import { PYRAMID_LEVELS, pyramidSources, pyramidReset, pyramidPush, rawAt, blockAt, levelAt, pyramidSample } from './dbfs/pyramid';
import { loadSavedScopeOptions } from './dbfs/saved-options';
import { createDarkPalette } from './dbfs/palette-dark';
import { PAL_MC } from './dbfs/palette-mccurdy';
import { initialiseCanvas } from './dbfs/init-canvas';
import { setDocked, setBeta, setTimeMode, setCaptureLength, handleResize } from './dbfs/view-settings';
import { renderFrame } from './dbfs/render';
import { moveVane } from '../../src/modules/insert-rack';
/**
 * The dBFS and ITU-R BS.1770 / EBU (European Broadcasting Union) R128 loudness scope: a strip chart of the peak dBFS of L and R and the
 * loudness (momentary and short-term LUFS (Loudness Units relative to Full Scale)), −60 … +6 dBFS.
 *
 * It took ideas from APK.softapp.TEST.AUDIO.DbfsMeters (LikeDotAudio) and from broadcast mastering scopes.
 * - The time scale is logarithmic (the default, more room for the recent history), super log, linear or SAMPLES.
 * - The capture length is maximum 5 minutes. Nothing older stays. CLEAR empties it.
 * - The reference grid has a 6 decibels step (grid-levels.ts). The log modes have no vertical grid lines.
 * - The hover HUD shows the values, so the canvas has no legend.
 * Why: the XTM's LOUDNESS tab shows the level and the loudness over time.
 */
export class DbfsView {
  container: HTMLElement | null;
  canvas: HTMLCanvasElement | null = null;
  context: CanvasRenderingContext2D | null = null;
  graphCanvas: HTMLCanvasElement | null = null;
  graphContext: CanvasRenderingContext2D | null = null;
  graphDirty: boolean = true;
  renderFrameCount: number = 0;
  _lastGraphRenderTime: number = 0;

  /** The time scale ('log' is the default). */
  timeMode: TimeScaleMode = 'log';
  /** Called when a key in the scope changes the time scale (scope-options.ts saves it). */
  onTimeModeChange: ((mode: TimeScaleMode) => void) | null = null;
  /** The audio engine, for the raw-sample tap of the SAMPLES time scale. */
  audioEngine: any = null;
  /** The log warp of the time axis (minimum 1). */
  beta: number = 15;
  logBetaDenominator: number = Math.log(1 + 15);

  /** The maximum capture length, in seconds (5 minutes). */
  maximumCaptureSeconds: number = 300;
  /** The capture length that shows, in seconds. */
  captureLength: number = 60;
  /** The history samples in each second (FPS (frames per second)). */
  captureSpeed: number = 60;
  lastPushTime: number = 0;
  pushAccumulator: number = 0;

  bufferSize: number;

  // The anti-shimmer peak pyramid (see dbfs/pyramid.ts). For each history array, level l holds the maximum of fixed
  // blocks of 2^l samples. The blocks start at the absolute sample index, so they do not move when the graph scrolls.
  /** The number of pyramid levels (blocks of maximum 16384 samples). */
  static readonly PYRAMID_LEVELS = PYRAMID_LEVELS;
  /** The number of samples written since the last clear. */
  absoluteCount: number = 0;
  pyramid: Map<Float32Array, { maximum: Float32Array[]; sum: Float32Array[] }> = new Map();
  /** The histL array that the pyramid was made for. */
  pyramidFor: Float32Array | null = null;

  historyLeft!: Float32Array;
  historyRight!: Float32Array;
  historySum!: Float32Array;
  historyDifference!: Float32Array;
  historyNormalizedLeft!: Float32Array;
  historyNormalizedRight!: Float32Array;
  historyNormalizedSum!: Float32Array;
  historyNormalizedDifference!: Float32Array;
  historyLufsMomentary!: Float32Array;
  historyLufsShortTerm!: Float32Array;
  historyLufsIntegrated!: Float32Array;
  historyPhase!: Float32Array;

  // The peak envelopes (envelope*) and the 400 milliseconds time-normalized values (normalized*), in dBFS.
  envelopeLeft: number = -60;
  envelopeRight: number = -60;
  envelopeSum: number = -60;
  envelopeDifference: number = -60;
  envelopeLufsMomentary: number = -60;
  envelopeLufsShortTerm: number = -60;
  normalizedLeft: number = -60;
  normalizedRight: number = -60;
  normalizedSum: number = -60;
  normalizedDifference: number = -60;
  /** The next write index of the ring buffers. */
  head: number = 0;
  /** The number of valid samples in the ring buffers. */
  count: number = 0;

  /** True while the pointer is on the lime line (−18 dBFS). */
  isHoveringLime: boolean = false;
  _lastHoveringLime: boolean = false;
  zoomFeedbackTime: number = 0;
  zoomFeedbackText: string = '';

  showLeftChannel: boolean;
  showRightChannel: boolean;
  showSum: boolean;
  showDifference: boolean;
  showLufs: boolean;
  showLufsShortTerm: boolean;
  showLufsIntegrated: boolean;
  show0DbfsLine: boolean;
  loudnessStandard: LoudnessStandardName;
  /** The closed captions (ANC (ancillary data)) over the trace. */
  showCaptions: boolean;
  /** The waveform fade at the left edge (requirement 14). */
  enableFade: boolean = false;
  /** The fade distance, in % (100 = no fade). */
  hfFadeDistance: number = 100;
  showHoverTelemetry: boolean = true;
  showCursorTrace: boolean = true;
  plotPhase: boolean = true;
  isDocked: boolean;
  hoverHorizontalPosition: number | null = null;
  hoverVerticalPosition: number | null = null;

  visibleNtpDots: VisibleNtpDot[] = [];
  hoveredNtpReceipt: NtpReceipt | null = null;

  peakMaximumLeft: number = -60;
  peakMaximumRight: number = -60;
  lufsMaximumMomentary: number = -60;
  clipCountLeft: number = 0;
  clipCountRight: number = 0;

  lastAudioTime: number = performance.now();
  hasSignalLost: boolean = false;

  /** The palette of the current theme. */
  PAL: Record<string, string>;
  /** A copy of the dark palette, the base of each theme palette. */
  PAL_DARK: Record<string, string> | null = null;
  static readonly PAL_MC: Record<string, string> = PAL_MC;

  wrapper: HTMLElement | null = null;
  hudElement: HTMLElement | null = null;
  dockButton: HTMLElement | null = null;
  dockContainer: HTMLElement | null = null;

  hudLeftChannel: HTMLElement | null = null;
  hudRightChannel: HTMLElement | null = null;
  hudSum: HTMLElement | null = null;
  hudDifference: HTMLElement | null = null;
  hudLufsMomentary: HTMLElement | null = null;
  hudLufsShortTerm: HTMLElement | null = null;
  hudLufsIntegrated: HTMLElement | null = null;
  hudLra: HTMLElement | null = null;
  hudMaximum: HTMLElement | null = null;
  hudClipRow: HTMLElement | null = null;
  hudClips: HTMLElement | null = null;
  hudTimeMode: HTMLElement | null = null;

  hudCheckboxLeftChannel: HTMLInputElement | null = null;
  hudCheckboxRightChannel: HTMLInputElement | null = null;
  hudCheckboxSum: HTMLInputElement | null = null;
  hudCheckboxDifference: HTMLInputElement | null = null;
  hudCheckboxLufsMomentary: HTMLInputElement | null = null;
  hudCheckboxLufsShortTerm: HTMLInputElement | null = null;
  hudCheckboxLufsIntegrated: HTMLInputElement | null = null;

  hudRowLeftChannel: HTMLElement | null = null;
  hudRowRightChannel: HTMLElement | null = null;
  hudRowSum: HTMLElement | null = null;
  hudRowDifference: HTMLElement | null = null;
  hudRowLufsMomentary: HTMLElement | null = null;
  hudRowLufsShortTerm: HTMLElement | null = null;
  hudRowLufsIntegrated: HTMLElement | null = null;

  _updateTraceToggles?: () => void;
  /** Called after CLEAR (scope-options.ts resets the loudness). */
  public onClear: (() => void) | null = null;
  resizeObserver?: ResizeObserver;
  /** The canvas size in device pixels, and the device pixel ratio (maximum 2). */
  width: number = 0;
  height: number = 0;
  devicePixelRatio: number = 1;

  /** Makes the view in containerEl with the saved options, and builds its DOM. Why: app.ts makes one view at start. */
  constructor(containerElement: HTMLElement | null) {
    this.container = containerElement;
    this.canvas = null;
    this.context = null;

    // The time scale: 'log' (the default) or another mode.
    this.timeMode = 'log';
    this.onTimeModeChange = null;
    this.beta = 15;
    this.logBetaDenominator = Math.log(1 + 15);

    // The capture controls: maximum 5 minutes (300 seconds) in the ring buffer, 60 seconds by default.
    this.maximumCaptureSeconds = 300; // 5 minutes: no analyzer keeps more (user, 2026-12-05).
    this.captureLength = 60;  // In seconds (the default shows 60 seconds of the past).
    this.captureSpeed = 240;  // 60 … 960 FPS (the default is 240 FPS).
    this.lastPushTime = 0;

    // The ring buffer holds 5 minutes. Older samples are overwritten.
    this.bufferSize = Math.round(this.maximumCaptureSeconds * this.captureSpeed);
    allocateHistories(this, this.bufferSize);
    this.envelopeLeft = -60;
    this.envelopeRight = -60;
    this.envelopeSum = -60;
    this.envelopeDifference = -60;
    this.normalizedLeft = -60;
    this.normalizedRight = -60;
    this.normalizedSum = -60;
    this.normalizedDifference = -60;
    this.head = 0;
    this.count = 0;

    // The hover and zoom state of the lime line.
    this.isHoveringLime = false;
    this.zoomFeedbackTime = 0;
    this.zoomFeedbackText = '';

    // The options (requirements 5, 6, 8, 14, 18): the saved trace and display flags.
    const saved = loadSavedScopeOptions();
    this.showLeftChannel = saved.showLeftChannel;
    this.showRightChannel = saved.showRightChannel;
    this.showSum = saved.showSum;
    this.showDifference = saved.showDifference;
    this.showLufs = saved.showLufs;
    this.showLufsShortTerm = saved.showLufsShortTerm;
    this.showLufsIntegrated = saved.showLufsIntegrated;
    this.show0DbfsLine = saved.show0DbfsLine;
    this.loudnessStandard = saved.loudnessStandard;
    this.showCaptions = saved.showCaptions;
    this.enableFade = false;         // The waveform fade (off by default: the full view).
    this.hfFadeDistance = 100;       // Requirement 14: the fade distance (100 % by default: no fade).
    this.showHoverTelemetry = true;  // Requirement 5: the hover HUD.
    this.showCursorTrace = true;     // Requirement 5: the cursor line.
    this.plotPhase = true;           // Requirement 18: the phase over time.
    this.isDocked = saved.isDocked;
    this.hoverHorizontalPosition = null;
    this.hoverVerticalPosition = null;

    // The maxima and the clip counts.
    this.peakMaximumLeft = -60;
    this.peakMaximumRight = -60;
    this.lufsMaximumMomentary = -60;
    this.clipCountLeft = 0;
    this.clipCountRight = 0;

    // The palette (APK.audio and the usual broadcast mastering colours).
    this.PAL = createDarkPalette();

    this.initializeCanvas();
  }

  /** See capture-steps.ts. Why: the controls call these through the view. */
  sliderToSeconds(sliderValue: number | string): number { return sliderToSeconds(sliderValue); }
  secondsToSlider(seconds: number): number { return secondsToSlider(seconds); }
  formatDuration(seconds: number): string { return formatDuration(seconds); }

  /** Gives the span that shows, in seconds (the capture length, maximum `maximumCaptureSeconds`). Why: each drawing step uses it. */
  getActiveSpanSeconds(): number {
    return Math.min(this.maximumCaptureSeconds || 300, this.captureLength);
  }

  /** See history.ts. Why: a new capture speed needs a new size. */
  resizeBuffer(newSize: number): void { resizeBuffer(this, newSize); }

  // The anti-shimmer pyramid (a mip-mapped history): see dbfs/pyramid.ts.
  private pyramidSources(): Float32Array[] { return pyramidSources(this); }
  private pyramidReset(): void { pyramidReset(this); }
  private pyramidPush(): void { pyramidPush(this); }
  private rawAt(history: Float32Array, absoluteIndex: number): number { return rawAt(this, history, absoluteIndex); }
  private blockAt(history: Float32Array, level: number, block: number, useMean: boolean): number { return blockAt(this, history, level, block, useMean); }
  private levelAt(history: Float32Array, level: number, absoluteIndex: number, useMean: boolean): number { return levelAt(this, history, level, absoluteIndex, useMean); }
  private pyramidSample(history: Float32Array, absoluteIndex: number, samplesPerPixel: number, position: number, meanOnly = false): number {
    return pyramidSample(this, history, absoluteIndex, samplesPerPixel, position, meanOnly);
  }

  /** Empties the history (history.ts). Why: CLEAR calls it. */
  clear(): void { clearHistory(this); }

  /** Builds the DOM (init-canvas.ts). Why: the constructor calls it. */
  initializeCanvas(): void { initialiseCanvas(this); }

  /** See view-settings.ts. Why: the controls and the configuration call the setters through the view. */
  setDocked(docked: boolean): void { setDocked(this, docked); }
  setBeta(beta: number): void { setBeta(this, beta); }
  setTimeMode(mode: TimeScaleMode): void { setTimeMode(this, mode); }
  setCaptureLength(seconds: number): void { setCaptureLength(this, seconds); }
  handleResize(box?: { width: number; height: number }): void { handleResize(this, box); }

  /** Adds the current levels to the history (history.ts). Why: renderFrame calls it for each frame. */
  push(decibelsLeft: number, decibelsRight: number, lufsMomentary: number, lufsShortTerm: number, phase: number = 1.0, decibelsSum: number = -60, decibelsDifference: number = -60, lufsIntegrated: number = -60): void {
    pushSample(this, decibelsLeft, decibelsRight, lufsMomentary, lufsShortTerm, phase, decibelsSum, decibelsDifference, lufsIntegrated);
  }

  /** The needles of the VU (Volume Unit) module, L and R (init-canvas.ts). */
  vuNeedles: Element[] = [];
  /** Renders one frame and moves the VU needles. Why: the XTM's meter loop calls it for each frame. */
  render(model: XtmModel, levels: MeterFrameTelemetry): void {
    renderFrame(this, model, levels);
    // The VU module: LEFT and RIGHT.
    const decibels = levels.vuDecibels ?? [-Infinity, -Infinity];
    this.vuNeedles.forEach((needle, needleIndex) => { const needleDecibels = decibels[needleIndex] ?? -Infinity; moveVane(needle, model.power && Number.isFinite(needleDecibels) ? needleDecibels : -30); });
  }
}
