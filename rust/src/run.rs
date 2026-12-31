// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The reader and the ear of the PROGRAMME loudness: two threads.
//! - `run`: reads the flow, K-weights it into 400 millisecond blocks, cuts its 16 kHz mono into phrases.
//! - `hear`: Whisper (tiny.en, two threads) tells which phrases have words; its sound labels ("(music)") are no words.

use crate::{kweight, state};
use std::collections::HashMap;
use std::sync::mpsc::{sync_channel, Receiver, RecvTimeoutError};
use std::time::{Duration, Instant};
use wbs_rackio::{lock, Reader, MAXIMUM_BLOCK, MAXIMUM_CHANNELS};
use wbs_speech::cut::{Cutter, Phrase, To16Kilohertz};
use wbs_speech::model::Model;
use wbs_speech::whisper::{pool, Ear};

/// A page must have asked within this time, or it rests (lazy off screen).
const AWAKE: Duration = Duration::from_secs(60);
/// The model goes after this much rest. Why: it takes 300 MB or more.
const KEEP: Duration = Duration::from_secs(120);
/// How often an asked flow is read.
const READ: Duration = Duration::from_millis(30);
/// How often the reader looks again while no flow is asked.
const REST: Duration = Duration::from_millis(500);
/// Whisper's size. Why: tiny tells speech from music well enough (tools/Business Case/2026-12-17, the test) at the least CPU (Central Processing Unit).
const SIZE: &str = "tiny";
const THREADS: usize = 2;

/// The Lo/Ro downmix levels: A/52 cmixlev and surmixlev '00', −3 decibels each (the M429's AC-3 carries these).
pub const DOWNMIX_CENTRE: f64 = std::f64::consts::FRAC_1_SQRT_2;
pub const DOWNMIX_SURROUND: f64 = std::f64::consts::FRAC_1_SQRT_2;

/// One 400 millisecond block: its end (unix seconds), its weighted mean square, and the Lo/Ro downmix's (5.1 only).
pub type Block = (f64, f64, Option<f64>);

/// The measure of samples: K-weighted 400 millisecond blocks (75 % overlap) and 16 kHz mono phrases.
/// Why: apart from the flow, so that a test feeds it a recording.
pub struct Measure {
    rate: f64,
    filters: Vec<[kweight::Biquad; 2]>,
    /// The squares of the current 100 millisecond part, per channel, and its samples.
    part: Vec<f64>,
    part_samples: usize,
    /// The last four 100 millisecond parts (weighted mean squares).
    parts: Vec<f64>,
    /// The same for the Lo/Ro downmix of a 5.1 flow (L R C LFE (Low-Frequency Effects) Ls Rs), A/85 5.2.7.
    downmix_part: f64,
    downmix_parts: Vec<f64>,
    to_16_kilohertz: To16Kilohertz,
    cutter: Cutter,
}

impl Measure {
    pub fn new(rate: u32, channels: usize) -> Measure {
        let rate = rate.max(1);
        Measure {
            rate: rate as f64,
            filters: vec![kweight::weighting_filters(rate as f64); channels],
            part: vec![0.0; channels],
            part_samples: 0,
            parts: Vec::new(),
            downmix_part: 0.0,
            downmix_parts: Vec::new(),
            to_16_kilohertz: To16Kilohertz::new(rate),
            cutter: Cutter::default(),
        }
    }
    /// Takes `block` (one `Vec` per channel) whose last sample is at `at` (unix seconds). Gives the 400 millisecond
    /// blocks (end time, weighted mean square) and the phrases that ended.
    pub fn push(&mut self, block: &[Vec<f32>], at: f64) -> (Vec<Block>, Vec<Phrase>) {
        let mut blocks = Vec::new();
        let samples_per_part = (self.rate / 10.0) as usize; // 100 milliseconds
        let channel_count = block.len().min(self.filters.len());
        let frames = block.first().map_or(0, Vec::len);
        let surround_5_1 = channel_count == 6;
        let mut weighted_5_1 = [0.0f64; 6];
        for frame_index in 0..frames {
            for (channel, samples) in block.iter().take(channel_count).enumerate() {
                let [shelf, high_pass] = &mut self.filters[channel];
                let weighted = high_pass.step(shelf.step(samples[frame_index] as f64));
                self.part[channel] += weighted * weighted;
                if surround_5_1 {
                    weighted_5_1[channel] = weighted;
                }
            }
            if surround_5_1 {
                // K-weighting is linear: the downmix of the weighted channels is the weighted downmix
                let left_only = weighted_5_1[0] + DOWNMIX_CENTRE * weighted_5_1[2] + DOWNMIX_SURROUND * weighted_5_1[4];
                let right_only = weighted_5_1[1] + DOWNMIX_CENTRE * weighted_5_1[2] + DOWNMIX_SURROUND * weighted_5_1[5];
                self.downmix_part += left_only * left_only + right_only * right_only;
            }
            self.part_samples += 1;
            if self.part_samples == samples_per_part {
                let mean_square: f64 = self.part.iter().enumerate().map(|(channel, sum)| kweight::weight(channel, channel_count) * sum / samples_per_part as f64).sum();
                self.part.iter_mut().for_each(|sum| *sum = 0.0);
                self.part_samples = 0;
                self.parts.push(mean_square);
                if self.parts.len() > 4 {
                    self.parts.remove(0);
                }
                if surround_5_1 {
                    self.downmix_parts.push(self.downmix_part / samples_per_part as f64);
                    self.downmix_part = 0.0;
                    if self.downmix_parts.len() > 4 {
                        self.downmix_parts.remove(0);
                    }
                }
                if self.parts.len() == 4 {
                    let downmix = (surround_5_1 && self.downmix_parts.len() == 4).then(|| self.downmix_parts.iter().sum::<f64>() / 4.0);
                    blocks.push((at - (frames - 1 - frame_index) as f64 / self.rate, self.parts.iter().sum::<f64>() / 4.0, downmix));
                }
            }
        }
        let mono_gain = 1.0 / block.len().max(1) as f32;
        let mono: Vec<f32> = (0..frames).map(|frame_index| block.iter().map(|samples| samples[frame_index]).sum::<f32>() * mono_gain).collect();
        (blocks, self.cutter.push(&self.to_16_kilohertz.push(&mono), at))
    }
}

/// One open flow.
struct Open {
    reader: Reader,
    cursor: usize,
    measure: Measure,
}

impl Open {
    fn new(flow: &str) -> Option<Open> {
        let reader = Reader::open(flow).filter(|reader| (1..=MAXIMUM_CHANNELS).contains(&reader.channels()))?;
        let cursor = reader.head().unwrap_or(0);
        let measure = Measure::new(reader.rate(), reader.channels());
        Some(Open { reader, cursor, measure })
    }
    /// Reads what is new: gives the 400 millisecond blocks and the phrases that ended.
    fn read(&mut self) -> (Vec<Block>, Vec<Phrase>) {
        let (mut blocks, mut phrases) = (Vec::new(), Vec::new());
        let ring_length = self.reader.ring_length().max(1);
        let Some(head) = self.reader.head() else { return (blocks, phrases) };
        let rate = self.reader.rate().max(1) as f64;
        let mut left = (head + ring_length - self.cursor) % ring_length;
        if left > ring_length / 5 * 4 {
            (self.cursor, left) = ((head + ring_length - MAXIMUM_BLOCK) % ring_length, MAXIMUM_BLOCK);
        }
        while left > 0 {
            let frame_count = left.min(MAXIMUM_BLOCK);
            let block = self.reader.read(self.cursor, frame_count);
            self.cursor = (self.cursor + frame_count) % ring_length;
            left -= frame_count;
            let (new_blocks, new_phrases) = self.measure.push(&block, wbs_common::now_seconds() - left as f64 / rate);
            blocks.extend(new_blocks);
            phrases.extend(new_phrases);
        }
        (blocks, phrases)
    }
}

/// Runs the reader until the Tap stops, and starts the ear. Each flow asked in the last minute is read.
pub(crate) fn run() {
    let (phrase_sender, phrase_receiver) = sync_channel::<(String, u64, Phrase)>(16);
    wbs_plugin::spawn_named("programme-whisper", move || hear(&phrase_receiver));
    let mut open: HashMap<String, (u64, Option<Open>)> = HashMap::new();
    let mut tried = Instant::now();
    while !wbs_common::is_shutting_down() {
        // The flows to read: (flow, epoch).
        let want: Vec<(String, u64)> = {
            let mut shared = lock(state());
            let mut wanted = Vec::new();
            for (flow, meter) in shared.meters.iter_mut() {
                if meter.asked.is_some_and(|asked| asked.elapsed() <= AWAKE) {
                    wanted.push((flow.clone(), meter.epoch));
                } else {
                    meter.state = "RESTING";
                }
            }
            wanted
        };
        open.retain(|flow, (epoch, _)| want.iter().any(|(wanted_flow, wanted_epoch)| wanted_flow == flow && wanted_epoch == epoch));
        let retry = tried.elapsed() >= Duration::from_secs(1);
        if retry {
            tried = Instant::now();
        }
        for (flow, epoch) in &want {
            let slot = open.entry(flow.clone()).or_insert((*epoch, None));
            if slot.1.is_none() && retry {
                slot.1 = Open::new(flow);
                if slot.1.is_none() {
                    lock(state()).meter(flow).state = "NO FLOW";
                }
            }
            let Some(opened) = slot.1.as_mut() else { continue };
            let (blocks, phrases) = opened.read();
            {
                let mut shared = lock(state());
                let meter = shared.meter(flow);
                if meter.epoch == *epoch {
                    blocks.into_iter().for_each(|(end_time, mean_square, downmix)| meter.programme.block_with(end_time, mean_square, downmix));
                    meter.programme.settle(wbs_common::now_seconds());
                    if meter.state == "NO FLOW" || meter.state == "RESTING" {
                        meter.state = "LISTENING";
                    }
                }
            }
            for phrase in phrases {
                let _ = phrase_sender.try_send((flow.clone(), *epoch, phrase)); // a full queue: that phrase is not heard, its blocks count as no speech
            }
        }
        std::thread::sleep(if want.is_empty() { REST } else { READ });
    }
}

/// Tells if Whisper's text has words: its sound labels in brackets or parentheses are none.
pub fn has_words(text: &str) -> bool {
    let mut depth = 0i32;
    text.chars().any(|character| match character {
        '(' | '[' | '*' | '♪' => { depth += 1; false }
        ')' | ']' => { depth -= 1; false }
        _ => depth <= 0 && character.is_alphabetic(),
    })
}

/// The ear: loads Whisper at the first phrase, marks the phrases with words, lets the model go after KEEP.
fn hear(phrase_receiver: &Receiver<(String, u64, Phrase)>) {
    let pool = pool(THREADS);
    let mut ear: Option<Ear> = None;
    let mut last = Instant::now();
    let mut retry: Option<Instant> = None;
    let all = |new_state: &'static str| {
        lock(state()).meters.values_mut().for_each(|meter| if meter.state != "RESTING" && meter.state != "NO FLOW" { meter.state = new_state })
    };
    while !wbs_common::is_shutting_down() {
        let (flow, epoch, phrase) = match phrase_receiver.recv_timeout(Duration::from_millis(500)) {
            Ok(received) => received,
            Err(RecvTimeoutError::Timeout) => {
                if ear.is_some() && last.elapsed() > KEEP {
                    ear = None;
                }
                continue;
            }
            Err(_) => return,
        };
        last = Instant::now();
        if ear.is_none() {
            if retry.is_some_and(|failed| failed.elapsed() < Duration::from_secs(20)) {
                continue;
            }
            let model = Model::of(SIZE, "en");
            let got = (|| {
                if !model.here() {
                    all("DOWNLOAD");
                    model.fetch(&|| !wbs_common::is_shutting_down(), &|_| {})?;
                }
                all("LOADING");
                Ear::load(&model.directory(), "en")
            })();
            match got {
                Ok(loaded) => {
                    ear = Some(loaded);
                    retry = None;
                    lock(state()).error.clear();
                    all("LISTENING");
                }
                Err(load_error) => {
                    wbs_log::warn("programme", &load_error);
                    all("ERROR");
                    lock(state()).error = load_error;
                    retry = Some(Instant::now());
                    continue;
                }
            }
        }
        let Some(listener) = ear.as_mut() else { continue };
        let heard = match &pool { Some(thread_pool) => thread_pool.install(|| listener.hear(&phrase.pcm)), None => listener.hear(&phrase.pcm) };
        let mut shared = lock(state());
        if let Some(meter) = shared.meters.get_mut(&flow).filter(|meter| meter.epoch == epoch) {
            if heard.as_deref().is_ok_and(has_words) {
                meter.programme.words(phrase.at, phrase.end);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn sound_labels_are_no_words() {
        use super::has_words;
        assert!(has_words("Good evening") && has_words("(laughs) Okay, we're moving."));
        assert!(!has_words("(upbeat music)") && !has_words("[MUSIC]") && !has_words("♪") && !has_words(""));
    }

    /// A/85 5.2.7: the same tone in phase in L, C and R reads 2.9 decibels louder in the Lo/Ro downmix (the "Loudness
    /// build-up"); in the surrounds alone 4.5 decibels softer; a stereo flow has no downmix.
    #[test]
    fn the_downmix_of_5_1() {
        use super::Measure;
        let rate = 48_000;
        let tone: Vec<f32> = (0..rate * 2).map(|sample_index| (0.1 * (2.0 * std::f64::consts::PI * 997.0 * sample_index as f64 / rate as f64).sin()) as f32).collect();
        let quiet = vec![0.0f32; tone.len()];
        let lkfs = |mean_square: f64| -0.691 + 10.0 * mean_square.log10();
        let last = |channels: Vec<&Vec<f32>>| {
            let block: Vec<Vec<f32>> = channels.into_iter().cloned().collect();
            let (blocks, _) = Measure::new(rate as u32, block.len()).push(&block, 2.0);
            *blocks.last().unwrap()
        };
        let (_, mean_square, downmix) = last(vec![&tone, &tone, &tone, &quiet, &quiet, &quiet]);
        let up = lkfs(downmix.unwrap()) - lkfs(mean_square);
        assert!((up - 2.87).abs() < 0.05, "L C R in phase: {up:.2} dB");
        let (_, mean_square, downmix) = last(vec![&quiet, &quiet, &quiet, &quiet, &tone, &tone]);
        let up = lkfs(downmix.unwrap()) - lkfs(mean_square);
        assert!((up + 4.5).abs() < 0.05, "the surrounds: {up:.2} dB");
        assert!(last(vec![&tone, &tone]).2.is_none(), "stereo: no downmix");
    }
}
