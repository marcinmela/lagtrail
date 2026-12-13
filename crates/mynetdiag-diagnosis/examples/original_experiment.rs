//! Prints the five runs of the original session's experiment (PLAN.md S18, ADR 021) as JSON:
//!
//! ```sh
//! cargo run -p mynetdiag-diagnosis --example original_experiment > fixtures/original-experiment.json
//! ```

fn main() {
    let experiment = mynetdiag_diagnosis::fixture::original_experiment();
    println!(
        "{}",
        serde_json::to_string_pretty(&experiment).expect("an experiment serializes")
    );
}
