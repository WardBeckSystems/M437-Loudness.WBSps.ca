// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! Plugs the PROGRAMME loudness into the Tap: /api/programme, and its reader.

use wbs_plugin::reply::{loads_object, query_value};
use wbs_plugin::{json_reply, Plugin, RouteResult};

/// The plugin. Why: the Tap host routes /api/programme to it.
struct ProgrammePlugin;

impl Plugin for ProgrammePlugin {
    wbs_plugin::endpoints!();
    fn name(&self) -> &'static str {
        "programme"
    }
    /// Answers GET /api/programme[?flow=].
    fn get(&self, path: &str, query: &str) -> Option<RouteResult> {
        (path == "/api/programme").then(|| Ok(json_reply(&crate::status(query_value(query, "flow").as_deref()))))
    }
    /// Answers POST /api/programme.
    fn post(&self, path: &str, body: &str) -> Option<RouteResult> {
        (path == "/api/programme").then(|| loads_object(body).and_then(|fields| crate::post(&fields)).map(|reply| json_reply(&reply)))
    }
}

/// Plugs it in and starts its reader.
pub fn plug() {
    wbs_plugin::register(&ProgrammePlugin);
    wbs_plugin::spawn_named("programme", crate::run::run);
}
