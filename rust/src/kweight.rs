// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The K-weighting of ITU-R BS.1770 at any sample rate: a high shelf, then a high-pass (the formulas of the
//! recommendation's 48 kHz filters, moved to the rate by the bilinear transform with prewarping).

/// One biquad: its coefficients and its state (direct form I).
#[derive(Clone, Copy, Debug, Default)]
pub struct Biquad {
    feedforward: [f64; 3],
    feedback: [f64; 2],
    input_history: [f64; 2],
    output_history: [f64; 2],
}

impl Biquad {
    /// Filters one sample.
    pub fn step(&mut self, input: f64) -> f64 {
        let output = self.feedforward[0] * input + self.feedforward[1] * self.input_history[0] + self.feedforward[2] * self.input_history[1]
            - self.feedback[0] * self.output_history[0]
            - self.feedback[1] * self.output_history[1];
        self.input_history = [input, self.input_history[0]];
        self.output_history = [output, self.output_history[0]];
        output
    }
}

/// The two stages of the K-weighting at `rate` hertz.
pub fn weighting_filters(rate: f64) -> [Biquad; 2] {
    let (shelf_frequency, shelf_gain_decibels, shelf_quality_factor) = (1681.974450955533, 3.999843853973347, 0.7071752369554196);
    let prewarped = (std::f64::consts::PI * shelf_frequency / rate).tan();
    let high_gain = 10f64.powf(shelf_gain_decibels / 20.0);
    let band_gain = high_gain.powf(0.4996667741545416);
    let normaliser = 1.0 + prewarped / shelf_quality_factor + prewarped * prewarped;
    let shelf = Biquad {
        feedforward: [
            (high_gain + band_gain * prewarped / shelf_quality_factor + prewarped * prewarped) / normaliser,
            2.0 * (prewarped * prewarped - high_gain) / normaliser,
            (high_gain - band_gain * prewarped / shelf_quality_factor + prewarped * prewarped) / normaliser,
        ],
        feedback: [2.0 * (prewarped * prewarped - 1.0) / normaliser, (1.0 - prewarped / shelf_quality_factor + prewarped * prewarped) / normaliser],
        ..Biquad::default()
    };
    let (high_pass_frequency, high_pass_quality_factor) = (38.13547087602444, 0.5003270373238773);
    let prewarped = (std::f64::consts::PI * high_pass_frequency / rate).tan();
    let normaliser = 1.0 + prewarped / high_pass_quality_factor + prewarped * prewarped;
    let high_pass = Biquad {
        feedforward: [1.0, -2.0, 1.0],
        feedback: [2.0 * (prewarped * prewarped - 1.0) / normaliser, (1.0 - prewarped / high_pass_quality_factor + prewarped * prewarped) / normaliser],
        ..Biquad::default()
    };
    [shelf, high_pass]
}

/// The weight of channel `channel` of `channel_count` (BS.1770 table 3): 5.1 = L R C LFE (Low-Frequency Effects) Ls Rs,
/// the LFE left out, the surrounds +1.5 decibels.
pub fn weight(channel: usize, channel_count: usize) -> f64 {
    match (channel_count, channel) {
        (6, 3) => 0.0,
        (6, 4 | 5) => 1.41,
        _ => 1.0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// BS.1770-4 table 1 and 2 at 48 kHz.
    #[test]
    fn the_48_khz_coefficients_are_those_of_the_recommendation() {
        let [shelf, high_pass] = weighting_filters(48_000.0);
        let near = |actual: f64, expected: f64| (actual - expected).abs() < 1e-9;
        assert!(near(shelf.feedforward[0], 1.53512485958697) && near(shelf.feedforward[1], -2.69169618940638) && near(shelf.feedforward[2], 1.19839281085285), "{shelf:?}");
        assert!(near(shelf.feedback[0], -1.69065929318241) && near(shelf.feedback[1], 0.73248077421585), "{shelf:?}");
        assert!(near(high_pass.feedback[0], -1.99004745483398) && near(high_pass.feedback[1], 0.99007225036621), "{high_pass:?}");
    }

    /// BS.1770-4: a 997 hertz sine at 0 dBFS (decibels relative to full scale) in one channel reads −3.01 LKFS (Loudness
    /// K-weighted relative to Full Scale), at 48 kHz and at 44.1 kHz.
    #[test]
    fn a_full_scale_997_hertz_sine_reads_minus_3_01() {
        for rate in [48_000.0, 44_100.0] {
            let [mut shelf, mut high_pass] = weighting_filters(rate);
            let sample_count = rate as usize * 4;
            let mean_square: f64 = (0..sample_count)
                .map(|sample_index| {
                    let input = (2.0 * std::f64::consts::PI * 997.0 * sample_index as f64 / rate).sin();
                    let output = high_pass.step(shelf.step(input));
                    if sample_index >= sample_count / 2 { output * output } else { 0.0 }
                })
                .sum::<f64>()
                / (sample_count / 2) as f64;
            let loudness = crate::gate::lkfs(mean_square);
            assert!((loudness + 3.01).abs() < 0.02, "{rate}: {loudness}");
        }
    }
}
