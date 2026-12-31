// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The PROGRAMME loudness of ATSC (Advanced Television Systems Committee) A/85:2026-07: the mean of the 400 millisecond
//! BS.1770 blocks in which someone speaks.
//!
//! - BS.1770 without the relative gate ("BS.1770-1"), with the absolute gate of −70 LKFS (Loudness K-weighted relative to Full Scale), plus a dialogue gate, over
//!   the whole programme (A/85 5.1.1, 5.2.2, 5.2.4). The relative gate is no substitute for the dialogue gate.
//! - Under 8 % speech, the full mix stands in (A/85 5.2.5, "a minimum example value of 8 % speech detection").
//! - dialnorm agrees when it is within ±2 decibels of the reading (A/85 section 6 and 7.1).
//!
//! The speech comes late: Whisper hears a phrase after it ends. A block waits SETTLE_SECONDS before it is counted, so that
//! the phrase it is in has been heard. Pure: the plugin's thread feeds it, the tests too.

use std::collections::VecDeque;

/// The absolute gate: the mean square of −70 LKFS, 10^((−70 + 0.691) / 10): LKFS carries the −0.691 decibels offset.
pub const ABSOLUTE_GATE_MEAN_SQUARE: f64 = 1.172_465_3e-7;
/// The share of speech under which the full mix stands in (A/85 5.2.5).
pub const SPEECH_SHARE_MINIMUM: f64 = 0.08;
/// The tolerance between dialnorm and the reading, decibels (A/85 section 6, 7.1).
pub const AGREE_DECIBELS: f64 = 2.0;
/// How long a block waits for Whisper, seconds: the longest phrase (5 s), Whisper's time, and some to spare.
pub const SETTLE_SECONDS: f64 = 12.0;
/// How far back the marks and the history go, seconds (the chart's 5 minutes; the analysers hold no more).
pub const KEEP_SECONDS: f64 = 300.0;

/// LKFS of a mean square.
pub fn lkfs(mean_square: f64) -> f64 {
    -0.691 + 10.0 * mean_square.log10()
}

/// The dialnorm of a loudness: its whole number below full scale, 1 … 31 (ATSC A/52 5.4.2.8).
pub fn dialnorm_for(lkfs: f64) -> Option<u8> {
    lkfs.is_finite().then(|| (-lkfs).round().clamp(1.0, 31.0) as u8)
}

/// Tells if `dialnorm` agrees with `lkfs` within ±2 decibels. None before a reading.
pub fn agrees(dialnorm: u8, lkfs: f64) -> Option<bool> {
    lkfs.is_finite().then(|| (-(dialnorm as f64) - lkfs).abs() <= AGREE_DECIBELS)
}

/// The reading.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Reading {
    /// PROGRAMME, LKFS: dialogue-gated, or the full mix under 8 % speech; minus infinity before the first block counts.
    pub programme: f64,
    /// The full mix with the absolute gate only, LKFS.
    pub full: f64,
    /// The share of the counted blocks with speech, 0 … 1.
    pub speech: f64,
    /// True when PROGRAMME is dialogue-gated.
    pub gated: bool,
    /// The blocks counted.
    pub blocks: u64,
    /// PROGRAMME of the Lo/Ro downmix (5.1 flows; A/85 5.2.7), gated alike; None for other flows.
    pub downmix: Option<f64>,
}

/// The sums of one programme.
#[derive(Default)]
pub struct Programme {
    /// Blocks not counted yet: (the time of their end, unix seconds; their weighted mean square; the downmix's).
    pending: VecDeque<(f64, f64, Option<f64>)>,
    /// The phrases with words: (start, end), unix seconds, oldest first.
    pub speech: VecDeque<(f64, f64)>,
    /// The sums of all the counted blocks and of those with speech: (sum of mean squares, blocks).
    all: (f64, u64),
    said: (f64, u64),
    /// The downmix's sums, over the same blocks (all, said).
    downmix_all: (f64, u64),
    downmix_said: (f64, u64),
    /// PROGRAMME each second: (unix seconds, LKFS).
    pub history: VecDeque<(f64, f64)>,
}

impl Programme {
    /// Takes a 400 millisecond block that ends at `end_time`.
    pub fn block(&mut self, end_time: f64, mean_square: f64) {
        self.block_with(end_time, mean_square, None);
    }
    /// Takes a 400 millisecond block that ends at `end_time`, with its Lo/Ro downmix's mean square (5.1 flows).
    pub fn block_with(&mut self, end_time: f64, mean_square: f64, downmix_mean_square: Option<f64>) {
        self.pending.push_back((end_time, mean_square, downmix_mean_square));
    }
    /// Takes a phrase that Whisper heard as words.
    pub fn words(&mut self, at: f64, end: f64) {
        self.speech.push_back((at, end));
    }
    /// Tells if a block that ends at `end_time` lies mostly in a phrase with words (its middle). Why: the cutter already pads a phrase by 300 milliseconds.
    fn spoken(&self, end_time: f64) -> bool {
        let middle = end_time - 0.2;
        self.speech.iter().any(|(start, end)| middle >= *start && middle <= *end)
    }
    /// Counts the blocks older than SETTLE_SECONDS at `now`, and lets the old marks go.
    pub fn settle(&mut self, now: f64) {
        while let Some(&(end_time, mean_square, downmix_mean_square)) = self.pending.front() {
            if end_time > now - SETTLE_SECONDS {
                break;
            }
            self.pending.pop_front();
            if mean_square > ABSOLUTE_GATE_MEAN_SQUARE {
                // the downmix is gated by the same blocks (the surround mix's gate), so the two compare like for like
                let spoken = self.spoken(end_time);
                self.all = (self.all.0 + mean_square, self.all.1 + 1);
                if spoken {
                    self.said = (self.said.0 + mean_square, self.said.1 + 1);
                }
                if let Some(downmix_mean_square) = downmix_mean_square {
                    self.downmix_all = (self.downmix_all.0 + downmix_mean_square, self.downmix_all.1 + 1);
                    if spoken {
                        self.downmix_said = (self.downmix_said.0 + downmix_mean_square, self.downmix_said.1 + 1);
                    }
                }
            }
        }
        while self.speech.front().is_some_and(|(_, end)| *end < now - KEEP_SECONDS) {
            self.speech.pop_front();
        }
        let reading = self.reading();
        if reading.blocks > 0 && self.history.back().is_none_or(|(time, _)| now - time >= 1.0) {
            self.history.push_back((now, reading.programme));
        }
        while self.history.front().is_some_and(|(time, _)| *time < now - KEEP_SECONDS) {
            self.history.pop_front();
        }
    }
    /// Gives the reading now.
    pub fn reading(&self) -> Reading {
        let mean_lkfs = |(sum, block_count)| if block_count > 0 { lkfs(sum / block_count as f64) } else { f64::NEG_INFINITY };
        let speech = if self.all.1 > 0 { self.said.1 as f64 / self.all.1 as f64 } else { 0.0 };
        let gated = speech >= SPEECH_SHARE_MINIMUM;
        let downmix = (self.downmix_all.1 > 0).then(|| if gated { mean_lkfs(self.downmix_said) } else { mean_lkfs(self.downmix_all) });
        Reading { programme: if gated { mean_lkfs(self.said) } else { mean_lkfs(self.all) }, full: mean_lkfs(self.all), speech, gated, blocks: self.all.1, downmix }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mean_square_of(loudness: f64) -> f64 {
        10f64.powf((loudness + 0.691) / 10.0)
    }

    /// Speech at −24 LKFS and loud music at −14 between it: PROGRAMME is the speech alone, −24, with no relative gate.
    #[test]
    fn programme_is_the_speech_blocks_alone() {
        let mut programme = Programme::default();
        for block_index in 0..200 {
            let end_time = block_index as f64 * 0.1 + 0.4;
            let talk = (block_index / 20) % 2 == 0;
            programme.block(end_time, if talk { mean_square_of(-24.0) } else { mean_square_of(-14.0) });
            if talk && block_index % 20 == 0 {
                programme.words(end_time - 0.2, end_time + 1.6);
            }
        }
        programme.settle(100.0);
        let reading = programme.reading();
        assert!(reading.gated && (reading.programme + 24.0).abs() < 0.05, "{reading:?}");
        assert!((reading.speech - 0.5).abs() < 0.06 && reading.full > -17.0, "{reading:?}");
    }

    /// Under 8 % speech the full mix stands in; nothing is counted before SETTLE_SECONDS; silence under −70 is not counted.
    #[test]
    fn little_speech_falls_back_and_blocks_wait_for_whisper() {
        let mut programme = Programme::default();
        for block_index in 0..100 {
            programme.block(block_index as f64 * 0.1, if block_index < 90 { mean_square_of(-20.0) } else { 0.0 });
        }
        programme.words(0.0, 0.3);
        programme.settle(5.0);
        assert_eq!(programme.reading().blocks, 0, "Whisper has not caught up yet");
        programme.settle(60.0);
        let reading = programme.reading();
        assert!(!reading.gated && (reading.programme + 20.0).abs() < 0.01 && reading.blocks == 90, "{reading:?}");
    }

    #[test]
    fn the_absolute_gate_is_at_minus_70_lkfs() {
        assert!((lkfs(ABSOLUTE_GATE_MEAN_SQUARE) + 70.0).abs() < 1e-5);
    }

    #[test]
    fn dialnorm_and_agree() {
        assert_eq!((dialnorm_for(-24.4), dialnorm_for(-40.0), dialnorm_for(0.5), dialnorm_for(f64::NEG_INFINITY)), (Some(24), Some(31), Some(1), None));
        assert_eq!((agrees(24, -25.9), agrees(24, -26.5), agrees(24, f64::NEG_INFINITY)), (Some(true), Some(false), None));
    }
}
