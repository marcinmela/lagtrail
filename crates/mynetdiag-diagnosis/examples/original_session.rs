//! Prints the fixture of the original diagnostic session (DESIGN §2, ADR 014) as JSON:
//!
//! ```sh
//! cargo run -p mynetdiag-diagnosis --example original_session > fixtures/original-session.json
//! ```

fn main() {
    let report = mynetdiag_diagnosis::fixture::original_session();
    println!(
        "{}",
        serde_json::to_string_pretty(&report).expect("a report serializes")
    );
}
