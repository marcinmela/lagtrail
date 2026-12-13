//! A DNS query that keeps the whole answer, over UDP or TCP: the DNS tool of the Tools tab
//! (S14, ADR 018; DESIGN §7 H).
//!
//! The probe engine's DNS probe ([`crate::ProbeSpec::dns`]) keeps what a diagnosis needs
//! (rcode, flags, addresses, TXT) and runs over UDP from a fixed source port. A person asking a
//! server by hand wants to see every record (MX, NS, SOA, …) and to choose the transport, so
//! this module sends its own query. It still takes its packet from the prober's budget, has a
//! hard timeout and stops when cancelled.

use std::net::{IpAddr, SocketAddr};
use std::time::Duration;

use hickory_proto::op::{Message, MessageType};
use hickory_proto::rr::Record;
use serde::{Deserialize, Serialize};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpStream, UdpSocket};
use tokio::time::Instant;
use tokio_util::sync::CancellationToken;

use crate::engine::Prober;
use crate::result::{ErrorCode, ProbeStatus, SkipReason};
use crate::spec::{DnsClass, DnsRecordType, MAX_TIMEOUT, SpecError};

/// How the query travels.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Transport {
    Udp,
    /// RFC 7766: a two-byte length before the message, one query per connection.
    Tcp,
}

/// One query.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DigQuery {
    pub server: IpAddr,
    pub port: u16,
    pub transport: Transport,
    pub name: String,
    pub record_type: DnsRecordType,
    pub class: DnsClass,
    /// For the whole exchange (TCP: connect, send and answer).
    pub timeout: Duration,
}

impl DigQuery {
    pub fn new(server: IpAddr, name: impl Into<String>, record_type: DnsRecordType) -> Self {
        DigQuery {
            server,
            port: 53,
            transport: Transport::Udp,
            name: name.into(),
            record_type,
            class: DnsClass::In,
            timeout: crate::DEFAULT_TIMEOUT,
        }
    }

    pub fn validate(&self) -> Result<(), SpecError> {
        if self.timeout.is_zero() || self.timeout > MAX_TIMEOUT {
            return Err(SpecError::Timeout);
        }
        if self.port == 0 {
            return Err(SpecError::Port);
        }
        if hickory_proto::rr::Name::from_ascii(&self.name).is_err() {
            return Err(SpecError::DnsName);
        }
        Ok(())
    }
}

/// One resource record, as text (zone-file style, as `dig` prints it).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DigRecord {
    pub name: String,
    pub ttl: u32,
    pub class: String,
    pub record_type: String,
    pub data: String,
}

/// The header flags of an answer.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct DigFlags {
    pub authoritative: bool,
    pub truncated: bool,
    pub recursion_desired: bool,
    pub recursion_available: bool,
    pub authentic_data: bool,
    pub checking_disabled: bool,
}

/// What came back.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DigResult {
    /// `ok` when an answer arrived (whatever its rcode); otherwise why not.
    pub status: ProbeStatus,
    pub transport: Transport,
    /// From sending the query (TCP: from the start of the connect) to the answer.
    pub rtt: Option<Duration>,
    /// TCP only: the handshake.
    pub connect: Option<Duration>,
    /// Response code (0 NOERROR, 2 SERVFAIL, 3 NXDOMAIN, …) and its name.
    pub rcode: Option<u16>,
    pub rcode_name: Option<String>,
    pub flags: DigFlags,
    pub answers: Vec<DigRecord>,
    pub authority: Vec<DigRecord>,
    pub additional: Vec<DigRecord>,
    /// Size of the answer.
    pub bytes: usize,
    /// Datagrams with another id or question, ignored (UDP).
    pub stale: u16,
}

impl DigResult {
    fn new(transport: Transport, status: ProbeStatus) -> Self {
        DigResult {
            status,
            transport,
            rtt: None,
            connect: None,
            rcode: None,
            rcode_name: None,
            flags: DigFlags::default(),
            answers: Vec::new(),
            authority: Vec::new(),
            additional: Vec::new(),
            bytes: 0,
            stale: 0,
        }
    }
}

/// The largest UDP answer read (EDNS is not offered, so 512 bytes are expected).
const MAX_UDP: usize = 4096;

/// Sends `query` and waits for its answer, at most `query.timeout`.
pub async fn query(prober: &Prober, query: &DigQuery, cancel: &CancellationToken) -> DigResult {
    if let Err(err) = query.validate() {
        return DigResult::new(
            query.transport,
            ProbeStatus::Error(ErrorCode::InvalidSpec(err)),
        );
    }
    let id = next_id();
    let Ok((question, wire)) =
        crate::probes::query_message(id, &query.name, query.record_type, query.class)
    else {
        return DigResult::new(
            query.transport,
            ProbeStatus::Error(ErrorCode::InvalidSpec(SpecError::DnsName)),
        );
    };
    let exchange = async {
        prober.limiter().acquire().await;
        let deadline = Instant::now() + query.timeout;
        let target = SocketAddr::new(query.server, query.port);
        let body = async {
            match query.transport {
                Transport::Udp => udp(target, id, &question, &wire).await,
                Transport::Tcp => tcp(target, id, &wire).await,
            }
        };
        match tokio::time::timeout_at(deadline, body).await {
            Ok(result) => result,
            Err(_) => DigResult::new(query.transport, ProbeStatus::Timeout),
        }
    };
    tokio::select! {
        biased;
        () = cancel.cancelled() => {
            DigResult::new(query.transport, ProbeStatus::Skipped(SkipReason::Cancelled))
        }
        result = exchange => result,
    }
}

async fn udp(
    target: SocketAddr,
    id: u16,
    question: &hickory_proto::op::Query,
    wire: &[u8],
) -> DigResult {
    let failed =
        |err: std::io::Error| DigResult::new(Transport::Udp, crate::net::classify(&err, true));
    let local: SocketAddr = match target {
        SocketAddr::V4(_) => (std::net::Ipv4Addr::UNSPECIFIED, 0).into(),
        SocketAddr::V6(_) => (std::net::Ipv6Addr::UNSPECIFIED, 0).into(),
    };
    let socket = match UdpSocket::bind(local).await {
        Ok(socket) => socket,
        Err(err) => return failed(err),
    };
    if let Err(err) = socket.connect(target).await {
        return failed(err);
    }
    let sent = Instant::now();
    if let Err(err) = socket.send(wire).await {
        return failed(err);
    }
    let mut buf = vec![0u8; MAX_UDP];
    let mut stale = 0u16;
    loop {
        let n = match socket.recv(&mut buf).await {
            Ok(n) => n,
            Err(err) => {
                let mut result = failed(err);
                result.stale = stale;
                return result;
            }
        };
        let rtt = sent.elapsed();
        let data = &buf[..n];
        if data.len() < 2 || data[..2] != id.to_be_bytes() {
            stale = stale.saturating_add(1);
            continue;
        }
        let Ok(message) = Message::from_vec(data) else {
            let mut result = DigResult::new(
                Transport::Udp,
                ProbeStatus::Error(ErrorCode::MalformedReply),
            );
            result.rtt = Some(rtt);
            return result;
        };
        if message.metadata.message_type != MessageType::Response
            || (!message.queries.is_empty() && message.queries.first() != Some(question))
        {
            stale = stale.saturating_add(1);
            continue;
        }
        let mut result = from_message(Transport::Udp, &message, n);
        result.rtt = Some(rtt);
        result.stale = stale;
        return result;
    }
}

async fn tcp(target: SocketAddr, id: u16, wire: &[u8]) -> DigResult {
    let failed =
        |err: std::io::Error| DigResult::new(Transport::Tcp, crate::net::classify(&err, false));
    let started = Instant::now();
    let mut stream = match TcpStream::connect(target).await {
        Ok(stream) => stream,
        Err(err) => return failed(err),
    };
    let connect = started.elapsed();
    let Ok(len) = u16::try_from(wire.len()) else {
        return DigResult::new(
            Transport::Tcp,
            ProbeStatus::Error(ErrorCode::InvalidSpec(SpecError::DnsName)),
        );
    };
    let mut framed = Vec::with_capacity(wire.len() + 2);
    framed.extend_from_slice(&len.to_be_bytes());
    framed.extend_from_slice(wire);
    if let Err(err) = stream.write_all(&framed).await {
        let mut result = failed(err);
        result.connect = Some(connect);
        return result;
    }
    let mut len = [0u8; 2];
    let read = async {
        stream.read_exact(&mut len).await?;
        let mut data = vec![0u8; usize::from(u16::from_be_bytes(len))];
        stream.read_exact(&mut data).await?;
        Ok::<_, std::io::Error>(data)
    };
    let data = match read.await {
        Ok(data) => data,
        Err(err) => {
            let mut result = if err.kind() == std::io::ErrorKind::UnexpectedEof {
                DigResult::new(
                    Transport::Tcp,
                    ProbeStatus::Error(ErrorCode::MalformedReply),
                )
            } else {
                failed(err)
            };
            result.connect = Some(connect);
            return result;
        }
    };
    let rtt = started.elapsed();
    let parsed = Message::from_vec(&data)
        .ok()
        .filter(|m| m.metadata.id == id && m.metadata.message_type == MessageType::Response);
    let mut result = match parsed {
        Some(message) => from_message(Transport::Tcp, &message, data.len()),
        None => DigResult::new(
            Transport::Tcp,
            ProbeStatus::Error(ErrorCode::MalformedReply),
        ),
    };
    result.rtt = Some(rtt);
    result.connect = Some(connect);
    result
}

fn record(r: &Record) -> DigRecord {
    DigRecord {
        name: r.name.to_string(),
        ttl: r.ttl,
        class: r.dns_class.to_string(),
        record_type: r.record_type().to_string(),
        data: r.data.to_string(),
    }
}

/// The parts of an answer the tool shows.
fn from_message(transport: Transport, message: &Message, bytes: usize) -> DigResult {
    let meta = &message.metadata;
    let mut result = DigResult::new(transport, ProbeStatus::Ok);
    result.rcode = Some(u16::from(meta.response_code));
    result.rcode_name = Some(meta.response_code.to_string());
    result.flags = DigFlags {
        authoritative: meta.authoritative,
        truncated: meta.truncation,
        recursion_desired: meta.recursion_desired,
        recursion_available: meta.recursion_available,
        authentic_data: meta.authentic_data,
        checking_disabled: meta.checking_disabled,
    };
    result.answers = message.answers.iter().map(record).collect();
    result.authority = message.authorities.iter().map(record).collect();
    result.additional = message.additionals.iter().map(record).collect();
    result.bytes = bytes;
    result
}

fn next_id() -> u16 {
    use std::hash::{BuildHasher, RandomState};
    use std::sync::OnceLock;
    use std::sync::atomic::{AtomicU64, Ordering};
    static SEED: OnceLock<RandomState> = OnceLock::new();
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let n = COUNTER.fetch_add(1, Ordering::Relaxed);
    SEED.get_or_init(RandomState::new).hash_one(n) as u16
}

#[cfg(test)]
mod tests {
    use std::net::Ipv4Addr;

    use hickory_proto::op::{OpCode, ResponseCode};
    use hickory_proto::rr::rdata::{A, MX};
    use hickory_proto::rr::{Name, RData, RecordData};
    use tokio::net::TcpListener;

    use super::*;

    const ADDR: Ipv4Addr = Ipv4Addr::new(192, 0, 2, 80);
    const LOOPBACK: IpAddr = IpAddr::V4(Ipv4Addr::LOCALHOST);

    /// An answer to `data` (a query) with one A and one MX record.
    fn answer_to(data: &[u8]) -> Vec<u8> {
        let query = Message::from_vec(data).unwrap();
        let q = query.queries[0].clone();
        let mut message = Message::response(query.metadata.id, OpCode::Query);
        message.metadata.recursion_available = true;
        message.metadata.response_code = ResponseCode::NoError;
        message.add_query(q.clone());
        message.answers.push(Record::from_rdata(
            q.name.clone(),
            300,
            A(ADDR).into_rdata(),
        ));
        let exchange = Name::from_ascii("mail.example.com.").unwrap();
        message.answers.push(Record::from_rdata(
            q.name.clone(),
            300,
            RData::MX(MX::new(10, exchange)),
        ));
        message.to_vec().unwrap()
    }

    fn quick(server: IpAddr, port: u16, transport: Transport) -> DigQuery {
        DigQuery {
            port,
            transport,
            timeout: Duration::from_secs(2),
            ..DigQuery::new(server, "example.com", DnsRecordType::Mx)
        }
    }

    #[tokio::test]
    async fn udp_answers_keep_every_record_and_skip_stale_datagrams() {
        let server = UdpSocket::bind((LOOPBACK, 0)).await.unwrap();
        let port = server.local_addr().unwrap().port();
        tokio::spawn(async move {
            let mut buf = [0u8; 512];
            let (n, from) = server.recv_from(&mut buf).await.unwrap();
            // A reply to an earlier query (other id) first.
            let mut stale = answer_to(&buf[..n]);
            stale[0] ^= 0xff;
            server.send_to(&stale, from).await.unwrap();
            server.send_to(&answer_to(&buf[..n]), from).await.unwrap();
        });
        let result = query(
            &Prober::default(),
            &quick(LOOPBACK, port, Transport::Udp),
            &CancellationToken::new(),
        )
        .await;
        assert_eq!(result.status, ProbeStatus::Ok, "{result:?}");
        assert_eq!(result.rcode, Some(0));
        assert_eq!(result.rcode_name.as_deref(), Some("No Error"));
        assert_eq!(result.stale, 1);
        assert!(result.flags.recursion_available);
        assert_eq!(result.answers.len(), 2);
        assert_eq!(result.answers[0].data, "192.0.2.80");
        assert_eq!(result.answers[1].record_type, "MX");
        assert_eq!(result.answers[1].data, "10 mail.example.com.");
        assert_eq!(result.answers[1].name, "example.com.");
        assert!(result.rtt.is_some());
    }

    #[tokio::test]
    async fn tcp_answers_are_length_prefixed() {
        let listener = TcpListener::bind((LOOPBACK, 0)).await.unwrap();
        let port = listener.local_addr().unwrap().port();
        tokio::spawn(async move {
            let (mut stream, _) = listener.accept().await.unwrap();
            let mut len = [0u8; 2];
            stream.read_exact(&mut len).await.unwrap();
            let mut data = vec![0u8; usize::from(u16::from_be_bytes(len))];
            stream.read_exact(&mut data).await.unwrap();
            let answer = answer_to(&data);
            let mut framed = (answer.len() as u16).to_be_bytes().to_vec();
            framed.extend_from_slice(&answer);
            stream.write_all(&framed).await.unwrap();
        });
        let result = query(
            &Prober::default(),
            &quick(LOOPBACK, port, Transport::Tcp),
            &CancellationToken::new(),
        )
        .await;
        assert_eq!(result.status, ProbeStatus::Ok, "{result:?}");
        assert_eq!(result.transport, Transport::Tcp);
        assert_eq!(result.answers.len(), 2);
        assert!(result.connect.is_some());
    }

    #[tokio::test]
    async fn a_refused_tcp_connect_is_an_error() {
        // Bind and drop: nothing listens on the port.
        let port = TcpListener::bind((LOOPBACK, 0))
            .await
            .unwrap()
            .local_addr()
            .unwrap()
            .port();
        // Windows reports a refused loopback connect only after its SYN retries (1–2 s).
        let mut q = quick(LOOPBACK, port, Transport::Tcp);
        q.timeout = Duration::from_secs(10);
        let result = query(&Prober::default(), &q, &CancellationToken::new()).await;
        assert_eq!(
            result.status,
            ProbeStatus::Error(ErrorCode::ConnectionRefused)
        );
    }

    #[tokio::test]
    async fn a_silent_server_times_out_and_a_cancel_stops_at_once() {
        let server = UdpSocket::bind((LOOPBACK, 0)).await.unwrap();
        let port = server.local_addr().unwrap().port();
        let mut q = quick(LOOPBACK, port, Transport::Udp);
        q.timeout = Duration::from_millis(200);
        let result = query(&Prober::default(), &q, &CancellationToken::new()).await;
        assert_eq!(result.status, ProbeStatus::Timeout);

        q.timeout = Duration::from_secs(30);
        let cancel = CancellationToken::new();
        let stop = cancel.clone();
        tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(50)).await;
            stop.cancel();
        });
        let begun = std::time::Instant::now();
        let result = query(&Prober::default(), &q, &cancel).await;
        assert_eq!(result.status, ProbeStatus::Skipped(SkipReason::Cancelled));
        assert!(begun.elapsed() < Duration::from_secs(5));
        drop(server);
    }

    #[test]
    fn invalid_queries_are_refused_before_sending() {
        let mut q = DigQuery::new(LOOPBACK, "bad name..example", DnsRecordType::A);
        assert_eq!(q.validate(), Err(SpecError::DnsName));
        q.name = "example.com".into();
        q.timeout = Duration::ZERO;
        assert_eq!(q.validate(), Err(SpecError::Timeout));
        q.timeout = Duration::from_secs(1);
        q.port = 0;
        assert_eq!(q.validate(), Err(SpecError::Port));
    }
}
