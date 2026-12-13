//! Diagnosis engine (DESIGN §8, ADR 014): turns the measurements of a scan into findings with
//! an evidence level, the path segments they blame or clear, what to do next, and the evidence
//! behind each one ("Why do we think so?").
//!
//! Two layers, both pure:
//!
//! 1. [`facts::extract`] reads a [`ScanReport`] into a flat map of [`Fact`]s (numbers and
//!    flags). It is the only code that knows the report's layout.
//! 2. [`engine::evaluate`] walks the decision tree of DESIGN §8.2 stage by stage and applies
//!    the declarative [`rules::RULES`] (a small Rust DSL, ADR 014) to the facts.
//!
//! The result has no text: every enum maps to a Fluent message in `locales/<lang>/findings.ftl`
//! through [`messages`]. The network fingerprint (§9.1) is measured in `mynetdiag-core`
//! (ADR 013).

pub mod engine;
pub mod experiments;
pub mod facts;
pub mod fixture;
pub mod messages;
pub mod model;
pub mod rules;

pub use facts::{Fact, Facts, Value};
pub use model::{
    Diagnosis, Evidence, Finding, FindingId, Kind, Level, Next, Segment, SegmentState, Stage,
};
use mynetdiag_core::scan::ScanReport;

/// Diagnoses a scan.
pub fn diagnose(report: &ScanReport) -> Diagnosis {
    engine::evaluate_builtin(&facts::extract(report))
}

#[cfg(test)]
mod tests;
