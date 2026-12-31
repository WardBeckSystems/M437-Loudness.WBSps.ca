// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The M437 PROGRAMME loudness (ATSC (Advanced Television Systems Committee) A/85) in the Tap: one flow, measured as A/85:2026-07 asks for long-form content,
//! and the dialnorm that agrees with it.
//!
//! LKFS (Loudness K-weighted relative to Full Scale) is the unit of the readings.
//!
//! ```text
//!   the flow the XTM (Ward-Beck XTM console) meters (POST /api/programme {flow})
//!     ├► K-weighting, 100 millisecond parts, 400 millisecond blocks (75 % overlap), absolute gate −70 LKFS, no relative gate ──┐
//!     └► 16 kHz mono ► phrases ► Whisper (its own thread, two cores at most) ► the phrases with words ────────┤
//!                                                    gate.rs: the blocks in a phrase with words = PROGRAMME ◄┘
//! ```
//!
//! Several flows at once: the flow the XTM meters (POST {flow}), and each flow that asks GET ?flow= (an M429 in AGILE
//! dialnorm asks for its input). Lazy: a flow is read and heard only while it was asked in the last minute ("lazy off
//! screen"); the model goes after two minutes of rest. Settings (flow, dialnorm) in programme.json beside the Tap log.
//!
//! dialnorm: the one that an M429 Codec Link sends in AC-3 from this flow, when one does (the link that is checked);
//! else the one set here.
//!
//! ```text
//! GET  /api/programme[?flow=]  {flow, state, error, programme, full, speech, gated, blocks, downmix, buildup,
//!                               dialnorm, dialnorm_from, dialnorm_for, agree, marks: [[start, end] …], history: [[t, lkfs] …], now}
//! POST /api/programme          {flow?, dialnorm? (1 … 31), clear?: true}
//! ```
//!
//! Papers: ATSC A/85 (https://www.atsc.org/atsc-documents/a85-techniques-for-establishing-and-maintaining-audio-loudness-for-digital-television/),
//! ATSC A/52:2018 section 5.4.2.8 (dialnorm).

pub mod gate;
pub mod kweight;
mod plugin;
mod run;

pub use run::{has_words, Measure};

pub use plugin::plug;

use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::Instant;

/// The dialnorm of a new Tap: 24, A/85's Target Loudness of −24 LKFS (A/85 section 6).
pub const DIALNORM_DEFAULT: u8 = 24;
/// A flow not asked for this long is forgotten, seconds.
const FORGET_SECONDS: u64 = 600;
/// The most flows measured at once. Why: each one has a programme in memory and a reader.
const MOST_METERS: usize = 32;

/// The measure of one flow.
#[derive(Default)]
pub(crate) struct Meter {
    pub programme: gate::Programme,
    /// What it does now: RESTING (not asked), DOWNLOAD, LOADING, LISTENING, NO FLOW, ERROR.
    pub state: &'static str,
    pub asked: Option<Instant>,
    /// Bumped by CLEAR: the reader starts again.
    pub epoch: u64,
}

/// What the API (Application Programming Interface) and the threads share.
pub(crate) struct State {
    /// The flow the XTM meters.
    pub flow: String,
    pub dialnorm: u8,
    pub meters: HashMap<String, Meter>,
    /// The model's error (one Whisper for all flows).
    pub error: String,
}

impl State {
    /// The meter of `flow`, made on the first ask.
    pub fn meter(&mut self, flow: &str) -> &mut Meter {
        self.meters.entry(flow.to_string()).or_insert_with(|| Meter { state: "RESTING", ..Meter::default() })
    }
}

pub(crate) fn state() -> &'static Mutex<State> {
    static STATE: OnceLock<Mutex<State>> = OnceLock::new();
    STATE.get_or_init(|| {
        let saved: Value = std::fs::read_to_string(file()).ok().and_then(|text| serde_json::from_str(&text).ok()).unwrap_or_default();
        Mutex::new(State {
            flow: saved["flow"].as_str().unwrap_or_default().to_string(),
            dialnorm: saved["dialnorm"].as_u64().filter(|dialnorm| (1..=31).contains(dialnorm)).map_or(DIALNORM_DEFAULT, |dialnorm| dialnorm as u8),
            meters: HashMap::new(),
            error: String::new(),
        })
    })
}

fn file() -> std::path::PathBuf {
    wbs_log::log_path().with_file_name("programme.json")
}

fn save(state: &State) {
    let _ = std::fs::write(file(), json!({"flow": state.flow, "dialnorm": state.dialnorm}).to_string());
}

/// A reading rounded to a tenth, or null when it is not finite.
fn rounded_to_tenth(value: f64) -> Value {
    if value.is_finite() { json!((value * 10.0).round() / 10.0) } else { Value::Null }
}

/// The dialnorm that an M429 Codec Link sends in AC-3 from `flow`: (dialnorm, "M429 LINK n"). Why: AGREE checks the
/// stream that goes out, not a number typed twice. Asked through the router, so it works split or not.
fn sent_dialnorm(flow: &str) -> Option<(u8, String)> {
    let codec = wbs_plugin::route_get("/api/codec", "").and_then(|reply| wbs_plugin::params::reply_value(&reply))?;
    codec["links"].as_array()?.iter().find_map(|link| {
        let transmit = &link["tx"];
        (transmit["on"] == true && transmit["codec"] == "ac3" && transmit["src"] == flow).then(|| {
            let dialnorm = transmit["stats"]["dialnorm_now"].as_u64().or(transmit["dialnorm"].as_u64()).unwrap_or(DIALNORM_DEFAULT as u64);
            (dialnorm.clamp(1, 31) as u8, format!("M429 LINK {}", link["n"]))
        })
    })
}

/// GET /api/programme[?flow=]. Why: the XTM's chart draws it; an M429 in AGILE reads it; asking wakes the reader.
pub fn status(flow: Option<&str>) -> Value {
    let (flow, set) = {
        let shared = wbs_rackio::lock(state());
        (flow.filter(|asked| !asked.is_empty()).unwrap_or(&shared.flow).to_string(), shared.dialnorm)
    };
    if let Err(error) = flow_id(&json!(flow)) {
        return json!({"model": "M437", "flow": "", "state": "ERROR", "error": error, "dialnorm": set, "now": wbs_common::now_seconds()});
    }
    // Outside the lock: the codec plugin may be another process.
    let sent = if flow.is_empty() { None } else { sent_dialnorm(&flow) };
    let mut shared = wbs_rackio::lock(state());
    let now = Instant::now();
    shared.meters.retain(|_, meter| meter.asked.is_some_and(|asked| now.duration_since(asked).as_secs() < FORGET_SECONDS));
    let error = shared.error.clone();
    if flow.is_empty() {
        return json!({"model": "M437", "flow": "", "state": "OFF", "error": error, "dialnorm": set, "now": wbs_common::now_seconds()});
    }
    // the flow that the XTM meters always has its place
    if !shared.meters.contains_key(&flow) && shared.meters.len() >= MOST_METERS && flow != shared.flow {
        return json!({"model": "M437", "flow": flow, "state": "ERROR", "error": format!("{MOST_METERS} flows are measured: no more"), "dialnorm": set, "now": wbs_common::now_seconds()});
    }
    let meter = shared.meter(&flow);
    meter.asked = Some(now);
    let reading = meter.programme.reading();
    let (dialnorm, from) = sent.unwrap_or((set, "SET".into()));
    json!({
        "model": "M437",
        "flow": flow, "state": meter.state, "error": error,
        "programme": rounded_to_tenth(reading.programme), "full": rounded_to_tenth(reading.full), "speech": (reading.speech * 1000.0).round() / 1000.0,
        "gated": reading.gated, "blocks": reading.blocks,
        // A/85 5.2.7: the Lo/Ro downmix of a 5.1 flow, and how much louder it is than the surround mix
        "downmix": reading.downmix.map(rounded_to_tenth),
        "buildup": reading.downmix.filter(|downmix| downmix.is_finite() && reading.programme.is_finite()).map(|downmix| ((downmix - reading.programme) * 10.0).round() / 10.0),
        "dialnorm": dialnorm, "dialnorm_from": from,
        "dialnorm_for": gate::dialnorm_for(reading.programme), "agree": gate::agrees(dialnorm, reading.programme),
        "marks": meter.programme.speech.iter().map(|(start, end)| json!([(start * 10.0).round() / 10.0, (end * 10.0).round() / 10.0])).collect::<Vec<_>>(),
        "history": meter.programme.history.iter().map(|(time, loudness)| json!([time.round(), rounded_to_tenth(*loudness)])).collect::<Vec<_>>(),
        "now": wbs_common::now_seconds(),
    })
}

/// Checks a flow ID. Why: it names a ring on the disk.
fn flow_id(value: &Value) -> Result<String, String> {
    let flow = value.as_str().ok_or("flow: a flow ID")?;
    if flow.len() > 128 || flow.chars().any(|character| character.is_whitespace() || character == '/') {
        return Err("flow: a flow ID".into());
    }
    Ok(flow.to_string())
}

/// POST /api/programme. Why: the XTM names the flow it meters, the face sets dialnorm, CLEAR starts a programme.
pub fn post(body: &Map<String, Value>) -> Result<Value, String> {
    {
        let mut shared = wbs_rackio::lock(state());
        if let Some(flow) = body.get("flow") {
            shared.flow = flow_id(flow)?;
        }
        if let Some(value) = body.get("dialnorm") {
            // A/52 5.4.2.8: 1 … 31; 0 is reserved
            shared.dialnorm = value.as_u64().filter(|dialnorm| (1..=31).contains(dialnorm)).ok_or("dialnorm: 1 … 31")? as u8;
        }
        if body.get("clear") == Some(&Value::Bool(true)) {
            let flow = shared.flow.clone();
            if let Some(meter) = shared.meters.get_mut(&flow) {
                meter.programme = gate::Programme::default();
                meter.epoch += 1;
            }
        }
        save(&shared);
    }
    Ok(status(None))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Two flows at once: the XTM's (POST) and one asked by name (GET ?flow=); dialnorm 1 … 31; no M429: SET.
    #[test]
    fn two_flows_and_the_dialnorm() {
        let object = |value: Value| value.as_object().cloned().unwrap();
        let reply = post(&object(json!({"flow": "wbs-test-a", "dialnorm": 27}))).unwrap();
        assert_eq!((reply["flow"].as_str(), reply["dialnorm"].as_u64(), reply["dialnorm_from"].as_str()), (Some("wbs-test-a"), Some(27), Some("SET")));
        assert_eq!(status(Some("wbs-test-b"))["flow"], "wbs-test-b");
        assert!(wbs_rackio::lock(state()).meters.contains_key("wbs-test-a") && wbs_rackio::lock(state()).meters.contains_key("wbs-test-b"));
        assert_eq!(status(None)["flow"], "wbs-test-a");
        assert!(post(&object(json!({"dialnorm": 0}))).is_err() && post(&object(json!({"flow": "a/b"}))).is_err());
        // a wrong flow has no meter, and a page that asks for one flow after the other gets no more than the limit
        assert_eq!(status(Some("../a"))["state"], "ERROR");
        for number in 0..MOST_METERS + 10 {
            status(Some(&format!("wbs-test-many-{number}")));
        }
        assert_eq!(wbs_rackio::lock(state()).meters.len(), MOST_METERS);
        assert_eq!(status(Some("wbs-test-one-more"))["state"], "ERROR");
        assert_eq!(status(None)["state"], "RESTING", "the flow of the XTM");
    }
}
