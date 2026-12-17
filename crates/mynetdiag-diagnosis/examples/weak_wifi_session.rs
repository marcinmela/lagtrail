//! Prints the fixture of a Quick scan over a weak Wi-Fi signal (S20, ADR 025) as JSON:
//!
//! ```sh
//! cargo run -p mynetdiag-diagnosis --example weak_wifi_session > fixtures/weak-wifi-session.json
//! ```

fn main() {
    let report = mynetdiag_diagnosis::fixture::weak_wifi_session();
    println!(
        "{}",
        serde_json::to_string_pretty(&report).expect("a report serializes")
    );
}
