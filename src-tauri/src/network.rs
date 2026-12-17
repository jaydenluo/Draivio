use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JsonResponse {
    pub status: u16,
    pub body: serde_json::Value,
    pub retry_after: u64,
}

pub fn client(timeout_seconds: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(timeout_seconds))
        .build()
        .map_err(|_| "无法创建网络请求".into())
}

pub fn retry_after(header: Option<&str>, now: std::time::SystemTime) -> u64 {
    let milliseconds = header
        .and_then(|value| {
            value
                .parse::<u64>()
                .ok()
                .map(|seconds| seconds.saturating_mul(1000))
                .or_else(|| {
                    httpdate::parse_http_date(value).ok().map(|date| {
                        date.duration_since(now)
                            .unwrap_or_default()
                            .as_millis()
                            .min(60000) as u64
                    })
                })
        })
        .unwrap_or(1000);
    milliseconds.clamp(1000, 60000)
}

/** One attempt only: callers decide whether a potentially paid request can be retried. */
pub async fn send_json(request: reqwest::RequestBuilder) -> Result<JsonResponse, String> {
    let response = request.send().await.map_err(|error| {
        if error.is_timeout() {
            "请求超时，请稍后重试"
        } else {
            "网络连接失败，请检查网络或代理设置"
        }
    })?;
    let status = response.status().as_u16();
    let retry_after = retry_after(
        response
            .headers()
            .get("retry-after")
            .and_then(|value| value.to_str().ok()),
        std::time::SystemTime::now(),
    );
    const MAX_RESPONSE_BYTES: usize = 16 * 1024 * 1024;
    const MAX_ERROR_BYTES: usize = 8 * 1024;
    let success = response.status().is_success();
    let body = if success || matches!(status, 402 | 403 | 429) {
        let limit = if success {
            MAX_RESPONSE_BYTES
        } else {
            MAX_ERROR_BYTES
        };
        use futures_util::StreamExt;
        let mut stream = response.bytes_stream();
        let mut bytes = Vec::new();
        while let Some(chunk) = stream.next().await {
            match chunk {
                Ok(chunk) if bytes.len().saturating_add(chunk.len()) <= limit => {
                    bytes.extend_from_slice(&chunk)
                }
                Ok(_) if success => return Err("供应商响应过大".into()),
                Err(_) if success => return Err("响应中断或格式无效".into()),
                _ => {
                    bytes.clear();
                    break;
                }
            }
        }
        if success {
            serde_json::from_slice(&bytes).map_err(|_| "响应中断或格式无效")?
        } else {
            image_error_code(&bytes)
        }
    } else {
        serde_json::Value::Null
    };
    Ok(JsonResponse {
        status,
        body,
        retry_after,
    })
}

// Supplier error bodies can echo credentials or prompt data. Only pass known codes to the editor.
fn image_error_code(bytes: &[u8]) -> serde_json::Value {
    use serde_json::{Value, json};
    let body: Value = serde_json::from_slice(bytes).unwrap_or(Value::Null);
    let error = body.get("error");
    let code = body
        .get("code")
        .or_else(|| error.and_then(|value| value.get("code")))
        .or_else(|| error.and_then(|value| value.get("type")))
        .and_then(Value::as_str);
    match code {
        Some(
            code @ ("insufficient_quota"
            | "quota_exceeded"
            | "billing_hard_limit_reached"
            | "rate_limit_exceeded"
            | "MODEL_RATE_LIMITED"
            | "MODEL_PROVIDER_RATE_LIMITED"
            | "PROVIDER_RATE_LIMITED"
            | "INSUFFICIENT_CREDITS"
            | "MODEL_PROVIDER_QUOTA_EXHAUSTED"
            | "MODEL_DAILY_CREDIT_LIMIT_REACHED"),
        ) => json!({ "code": code }),
        _ => Value::Null,
    }
}

#[cfg(test)]
mod tests {
    use super::image_error_code;
    use serde_json::{Value, json};

    #[test]
    fn image_error_code_preserves_only_known_codes() {
        assert_eq!(
            image_error_code(br#"{"error":{"type":"insufficient_quota","message":"private"}}"#),
            json!({"code":"insufficient_quota"})
        );
        assert_eq!(image_error_code(br#"{"code":"private"}"#), Value::Null);
    }
}
