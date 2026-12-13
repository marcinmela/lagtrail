//! "Turn into a monitor" (DESIGN §7 H): saves a tool's request as a row of the `monitor` table
//! (migration 0001). Scheduling it is S15's job; this only writes the configuration (ADR 018).
//!
//! The query lives here, not in a store module, so this session and S15 (which owns the
//! monitors' store API) do not both add one; S15 may move it.

use std::time::Duration;

use mynetdiag_store::Store;

use super::request::ToolRequest;

/// Shortest and longest monitor interval accepted (DESIGN §10.2: at most one cycle per second).
pub const INTERVAL_MS: (u64, u64) = (1_000, 24 * 3600 * 1000);

/// Inserts a monitor for `request` and returns its id. `interval` defaults to the kind's.
pub fn save(
    store: &Store,
    request: &ToolRequest,
    interval: Option<Duration>,
    enabled: bool,
) -> Result<i64, mynetdiag_store::Error> {
    let (kind, default) = request.monitor_kind();
    let interval = interval.unwrap_or(default);
    let interval_ms = i64::try_from(interval.as_millis()).unwrap_or(i64::MAX);
    let config = serde_json::to_string(request).expect("a request serializes");
    let conn = store.connection();
    conn.execute(
        "INSERT INTO monitor (kind, config, interval_ms, enabled) VALUES (?1, ?2, ?3, ?4)",
        (kind, config, interval_ms, enabled),
    )?;
    Ok(conn.last_insert_rowid())
}

#[cfg(test)]
mod tests {
    use mynetdiag_probe::dig::Transport;

    use super::*;

    #[test]
    fn a_request_becomes_a_monitor_row() {
        let store = Store::open_in_memory().unwrap();
        let request = ToolRequest::Dns {
            server: "192.0.2.53".into(),
            protocol: Transport::Udp,
            name: "example.com".into(),
            record_type: mynetdiag_probe::DnsRecordType::A,
            timeout_ms: 2000,
        };
        let id = save(&store, &request, None, true).unwrap();
        let second = save(
            &store,
            &ToolRequest::Whoami,
            Some(Duration::from_secs(600)),
            false,
        )
        .unwrap();
        assert_ne!(id, second);
        let (kind, config, interval, enabled): (String, String, i64, bool) = store
            .connection()
            .query_row(
                "SELECT kind, config, interval_ms, enabled FROM monitor WHERE id = ?1",
                [id],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
            )
            .unwrap();
        assert_eq!((kind.as_str(), interval, enabled), ("dns", 10_000, true));
        let back: ToolRequest = serde_json::from_str(&config).unwrap();
        assert_eq!(back, request);
        let (kind, interval, enabled): (String, i64, bool) = store
            .connection()
            .query_row(
                "SELECT kind, interval_ms, enabled FROM monitor WHERE id = ?1",
                [second],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .unwrap();
        assert_eq!(
            (kind.as_str(), interval, enabled),
            ("public_ip", 600_000, false)
        );
    }
}
