use redis::aio::ConnectionManager;
use std::{
    collections::HashMap,
    env,
    sync::{
        Arc,
        atomic::{AtomicU64, Ordering},
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tokio::{sync::RwLock, time};

const WINDOW: Duration = Duration::from_secs(60);
const REDIS_TIMEOUT: Duration = Duration::from_millis(100);
const REDIS_PROBE_INTERVAL: Duration = Duration::from_secs(5);
const REDIS_COUNTER_SCRIPT: &str = r#"
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
return {count, redis.call('PTTL', KEYS[1])}
"#;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(crate) struct LimitDecision {
    pub allowed: bool,
    pub retry_after_seconds: u64,
}

#[derive(Clone)]
struct ActiveRedis {
    generation: u64,
    connection: ConnectionManager,
}

#[derive(Clone, Copy)]
struct MemoryCounter {
    count: u64,
    expires_at: Instant,
}

pub(crate) struct RateLimiter {
    limit: u64,
    memory: RwLock<HashMap<String, MemoryCounter>>,
    redis: RwLock<Option<ActiveRedis>>,
    generation: AtomicU64,
    redis_url: String,
    redis_password: Option<String>,
}

impl RateLimiter {
    pub(crate) fn new(limit: u64) -> Arc<Self> {
        let redis_url = env::var("REDIS_URL")
            .ok()
            .filter(|value| !value.trim().is_empty())
            .unwrap_or_else(|| "redis://localhost:6379".to_owned());
        let redis_password = env::var("REDIS_PASSWORD")
            .ok()
            .filter(|value| !value.is_empty());
        let limiter = Arc::new(Self {
            limit,
            memory: RwLock::new(HashMap::new()),
            redis: RwLock::new(None),
            generation: AtomicU64::new(0),
            redis_url,
            redis_password,
        });
        tracing::info!("rate-limit backend is memory; probing redis in background");
        tokio::spawn(Self::probe_loop(Arc::clone(&limiter)));
        limiter
    }

    pub(crate) async fn check(&self, app_id: &str) -> LimitDecision {
        let active_redis = self.redis.read().await.clone();
        if let Some(active) = active_redis {
            match time::timeout(
                REDIS_TIMEOUT,
                increment_redis(active.connection.clone(), app_id),
            )
            .await
            {
                Ok(Ok((count, ttl_ms))) => {
                    return decision(count.max(0) as u64, self.limit, ttl_ms.max(0) as u64);
                }
                Ok(Err(_)) | Err(_) => {
                    self.disable_if_current(active.generation).await;
                }
            }
        }
        self.increment_memory(app_id).await
    }

    async fn increment_memory(&self, app_id: &str) -> LimitDecision {
        let now = Instant::now();
        let mut counters = self.memory.write().await;
        counters.retain(|_, counter| counter.expires_at > now);
        let counter = counters.entry(app_id.to_owned()).or_insert(MemoryCounter {
            count: 0,
            expires_at: now + WINDOW,
        });
        counter.count = counter.count.saturating_add(1);
        decision(
            counter.count,
            self.limit,
            duration_millis_ceil(counter.expires_at.saturating_duration_since(now)),
        )
    }

    async fn disable_if_current(&self, generation: u64) {
        let mut active = self.redis.write().await;
        if active.as_ref().is_some_and(|redis| redis.generation == generation) {
            *active = None;
            tracing::warn!("rate-limit backend switched to memory");
        }
    }

    async fn probe_loop(limiter: Arc<Self>) {
        loop {
            let active = limiter.redis.read().await.clone();
            if let Some(active) = active {
                if probe_existing_connection(active.connection.clone()).await {
                    let mut current = limiter.redis.write().await;
                    if current.is_none() {
                        let generation = limiter.generation.fetch_add(1, Ordering::SeqCst) + 1;
                        *current = Some(ActiveRedis {
                            generation,
                            connection: active.connection,
                        });
                        tracing::info!("rate-limit backend switched to redis");
                    }
                } else {
                    limiter.disable_if_current(active.generation).await;
                }
            } else if let Some(connection) = limiter.connect_and_probe().await {
                let generation = limiter.generation.fetch_add(1, Ordering::SeqCst) + 1;
                *limiter.redis.write().await = Some(ActiveRedis {
                    generation,
                    connection,
                });
                tracing::info!("rate-limit backend switched to redis");
            }
            limiter.remove_expired_memory_counters().await;
            time::sleep(REDIS_PROBE_INTERVAL).await;
        }
    }

    async fn connect_and_probe(&self) -> Option<ConnectionManager> {
        let redis_url = redis_url_with_password(&self.redis_url, self.redis_password.as_deref())?;
        let client = redis::Client::open(redis_url.as_str()).ok()?;
        let connection_result = time::timeout(REDIS_TIMEOUT, async {
            let connection = client.get_connection_manager().await.ok()?;
            if probe_redis_connection(connection.clone()).await {
                Some(connection)
            } else {
                None
            }
        })
        .await;
        connection_result.ok().flatten()
    }

    async fn remove_expired_memory_counters(&self) {
        let now = Instant::now();
        self.memory
            .write()
            .await
            .retain(|_, counter| counter.expires_at > now);
    }
}

async fn probe_existing_connection(connection: ConnectionManager) -> bool {
    time::timeout(REDIS_TIMEOUT, probe_redis_connection(connection.clone()))
        .await
        .is_ok_and(|succeeded| succeeded)
}

async fn probe_redis_connection(connection: ConnectionManager) -> bool {
    let probe_key = format!("realtime-engine:probe:{}", probe_id());
    increment_redis_key(connection, &probe_key).await.is_ok()
}

async fn increment_redis(
    connection: ConnectionManager,
    app_id: &str,
) -> redis::RedisResult<(i64, i64)> {
    let key = format!("realtime-engine:rate:{app_id}");
    increment_redis_key(connection, &key).await
}

async fn increment_redis_key(
    mut connection: ConnectionManager,
    key: &str,
) -> redis::RedisResult<(i64, i64)> {
    redis::cmd("EVAL")
        .arg(REDIS_COUNTER_SCRIPT)
        .arg(1)
        .arg(key)
        .arg(WINDOW.as_millis() as u64)
        .query_async(&mut connection)
        .await
}

fn redis_url_with_password(redis_url: &str, password: Option<&str>) -> Option<String> {
    let Some(password) = password else {
        return Some(redis_url.to_owned());
    };
    let mut parsed = url::Url::parse(redis_url).ok()?;
    if parsed.username().is_empty() {
        parsed.set_username("").ok()?;
    }
    parsed.set_password(Some(password)).ok()?;
    Some(parsed.into())
}

fn decision(count: u64, limit: u64, ttl_ms: u64) -> LimitDecision {
    LimitDecision {
        allowed: count <= limit,
        retry_after_seconds: ttl_ms.saturating_add(999) / 1000,
    }
}

fn duration_millis_ceil(duration: Duration) -> u64 {
    (duration.as_nanos().saturating_add(999_999) / 1_000_000) as u64
}

fn probe_id() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    format!("{}-{nanos}", std::process::id())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn memory_limiter(limit: u64) -> RateLimiter {
        RateLimiter {
            limit,
            memory: RwLock::new(HashMap::new()),
            redis: RwLock::new(None),
            generation: AtomicU64::new(0),
            redis_url: String::new(),
            redis_password: None,
        }
    }

    #[test]
    fn permits_limit_and_reports_fixed_window_retry_time() {
        assert_eq!(
            decision(3, 3, 1_001),
            LimitDecision {
                allowed: true,
                retry_after_seconds: 2,
            }
        );
        assert_eq!(duration_millis_ceil(Duration::from_nanos(1)), 1);
        assert_eq!(
            decision(4, 3, 60_000),
            LimitDecision {
                allowed: false,
                retry_after_seconds: 60,
            }
        );
    }

    #[test]
    fn password_setting_overrides_url_password_and_keeps_username() {
        assert_eq!(
            redis_url_with_password("redis://localhost:6379", Some("new pass" )).as_deref(),
            Some("redis://:new%20pass@localhost:6379")
        );
        assert_eq!(
            redis_url_with_password("redis://old:old-pass@localhost:6379", Some("new-pass" )).as_deref(),
            Some("redis://old:new-pass@localhost:6379")
        );
        assert_eq!(
            redis_url_with_password("redis://old:old-pass@localhost:6379", None).as_deref(),
            Some("redis://old:old-pass@localhost:6379")
        );
    }

    #[tokio::test]
    async fn memory_counter_enforces_independent_per_app_windows() {
        let limiter = memory_limiter(2);

        assert!(limiter.increment_memory("example_app").await.allowed);
        assert!(limiter.increment_memory("example_app").await.allowed);
        assert!(!limiter.increment_memory("example_app").await.allowed);
        assert!(limiter.increment_memory("another_app").await.allowed);
    }
}
