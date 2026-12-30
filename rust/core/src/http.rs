//! HTTP transport: native reqwest client (rustls) with HTTP/2.
//!
//! Why native (2026-12-20): the embed host hard-blocks HTTP/1.1, so
//! HTTP/2 is mandatory. The previous transport shelled out to system
//! curl, which has HTTP/2 on macOS/Linux but not in Microsoft's bundled
//! Windows curl.exe — Windows needed a bundled curl.exe in a zip. A
//! native client removes the external dependency on every platform.
//!
//! Open risk, pending a VN-IP test: Cloudflare may fingerprint the
//! rustls TLS stack differently from curl/browsers and 403 it, as it
//! did Python clients (measured: Python 403 from non-VN IPs, curl with
//! the same headers 200). If the embed/CDN hosts block this transport,
//! revert to the curl transport from git history — do not add captcha
//! solving or browser extraction.
//!
//! Semantics kept identical to the curl transport so callers did not
//! change: no redirect following (curl had no `-L`), total-request
//! timeout (curl `-m`), gzip/brotli decompression (curl
//! `--compressed`), and a non-200 status is a `Response`, not an error
//! — only transport failures (DNS, TLS, connection, timeout) error.
use crate::error::{NguoncError, Result};
use std::collections::HashMap;
use std::sync::OnceLock;
use std::time::Duration;

pub const USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

/// Result of an HTTP fetch: status code, body and response headers (lowercase keys).
#[derive(Debug)]
pub struct Response {
    pub status: u16,
    pub body: Vec<u8>,
    pub headers: HashMap<String, String>,
}

impl Response {
    pub fn text(&self) -> String {
        String::from_utf8_lossy(&self.body).into_owned()
    }

    /// The fetch succeeded at the HTTP level but the status was not 200.
    pub fn check_status(&self, url: &str) -> Result<()> {
        if self.status == 200 {
            Ok(())
        } else {
            Err(NguoncError::from_response(url, self.status, &self.body))
        }
    }
}

/// Shared client: connection pooling matters for segment downloads
/// (hundreds of requests to one CDN host reuse HTTP/2 connections
/// instead of a fresh curl process + TLS handshake per segment).
fn client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            // curl had no -L: a 3xx must surface to the caller, whose
            // check_status turns it into an error, not silently follow.
            .redirect(reqwest::redirect::Policy::none())
            // Persist cookies across requests like a browser: since
            // 2026-12-29 the embed host answers `session_denied` /
            // Turnstile-without-grant, which smells like the bootstrap
            // POST now has to present the session cookie the embed
            // shell GET set. The curl transport never kept cookies.
            .cookie_store(true)
            .build()
            .expect("reqwest client with rustls should always build")
    })
}

/// Simple GET used for public pages (movie page, JSON episodes endpoint).
/// Fails on any non-200 status instead of returning an error page as text.
/// (The curl-era `get` returned a Cloudflare 403 page as if it were the
/// movie page, and `scrape` then reported the misleading "Could not find
/// episode data on page".)
pub async fn get(url: &str, referer: Option<&str>) -> Result<String> {
    let resp = fetch(url, referer, "GET", &[], None, 30).await?;
    resp.check_status(url)?;
    Ok(resp.text())
}

/// Full fetch. HTTP/2 is negotiated via ALPN on HTTPS (the embed host
/// requires it and hard-blocks HTTP/1.1); plain-HTTP URLs (local test
/// servers) use HTTP/1.1.
pub async fn fetch(
    url: &str,
    referer: Option<&str>,
    method: &str,
    headers: &[(&str, &str)],
    body: Option<&str>,
    timeout: u64,
) -> Result<Response> {
    let method = reqwest::Method::from_bytes(method.as_bytes())
        .map_err(|e| NguoncError::Transport(format!("bad method {method}: {e}")))?;
    let mut req = client()
        .request(method, url)
        .timeout(Duration::from_secs(timeout));
    // Default User-Agent unless the caller set one (download does).
    if !headers
        .iter()
        .any(|(k, _)| k.eq_ignore_ascii_case("user-agent"))
    {
        req = req.header(reqwest::header::USER_AGENT, USER_AGENT);
    }
    if let Some(r) = referer {
        req = req.header(reqwest::header::REFERER, r);
    }
    for (k, v) in headers {
        req = req.header(*k, *v);
    }
    if let Some(b) = body {
        req = req.body(b.to_string());
    }
    let resp = req.send().await.map_err(|e| map_err(url, timeout, e))?;
    let status = resp.status().as_u16();
    let headers = resp
        .headers()
        .iter()
        .map(|(k, v)| {
            (
                k.as_str().to_string(),
                v.to_str().unwrap_or_default().to_string(),
            )
        })
        .collect();
    let body = resp.bytes().await.map_err(|e| map_err(url, timeout, e))?;
    Ok(Response {
        status,
        body: body.to_vec(),
        headers,
    })
}

fn map_err(url: &str, timeout: u64, e: reqwest::Error) -> NguoncError {
    if e.is_timeout() {
        return NguoncError::Timeout {
            url: url.to_string(),
            timeout_secs: timeout,
        };
    }
    // reqwest's Display is opaque ("error sending request for url (…)"):
    // append the source chain so DNS/TLS/connect causes are visible in
    // the message the user reports.
    let mut msg = format!("request failed for {url}: {e}");
    let mut source = std::error::Error::source(&e);
    while let Some(cause) = source {
        msg.push_str(&format!(": {cause}"));
        source = cause.source();
    }
    NguoncError::Transport(msg)
}

#[cfg(test)]
mod tests {
    use super::fetch;

    /// Live check that the native transport negotiates HTTP/2 and
    /// decompresses, through our own fetch(). Ignored by default so CI
    /// never depends on the network; run explicitly with
    /// `cargo test -p nguonc-core -- --ignored`.
    /// This does NOT prove the embed/CDN hosts accept the rustls
    /// fingerprint — that needs a VN IP (see module docs).
    #[tokio::test]
    #[ignore = "live network check"]
    async fn fetch_negotiates_http2() {
        let resp = fetch(
            "https://www.cloudflare.com/cdn-cgi/trace",
            None,
            "GET",
            &[],
            None,
            30,
        )
        .await
        .expect("fetch cloudflare trace");
        assert_eq!(resp.status, 200);
        assert!(
            resp.text().contains("http=http/2"),
            "expected HTTP/2, trace was: {}",
            resp.text()
        );
    }
}
