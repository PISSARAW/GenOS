use genos_api::security::{RateLimiter, TenantAuth};
use genos_api::server::start_server;
use std::env;

fn print_help() {
    println!(
        "GenOS REST API Server\n\nUsage: genos-api [OPTIONS]\n\nOptions:\n  --host <HOST>       Bind address (default: 127.0.0.1)\n  --port <PORT>       Bind port (default: 8085)\n  --api-key <KEY>     Development API key\n  -h, --help          Print this help\n  -V, --version       Print version"
    );
}

fn parse_args(args: &[String]) -> Result<Option<(String, u16, Option<String>)>, String> {
    let mut host = env::var("GENOS_API_HOST")
        .or_else(|_| env::var("GENOS_HOST"))
        .unwrap_or_else(|_| "127.0.0.1".to_string());
    let mut port: u16 = env::var("GENOS_API_PORT")
        .or_else(|_| env::var("GENOS_PORT"))
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8085);
    let mut api_key = None;
    let mut index = 1;
    while index < args.len() {
        let option = args[index].as_str();
        if matches!(option, "-h" | "--help") {
            print_help();
            return Ok(None);
        }
        if matches!(option, "-V" | "--version") {
            println!("genos-api 0.1.0");
            return Ok(None);
        }
        let value = args
            .get(index + 1)
            .ok_or_else(|| format!("Missing value for {}.", option))?;
        match option {
            "--port" => {
                port = value
                    .parse()
                    .map_err(|_| format!("Invalid port '{}'.", value))?
            }
            "--host" => host = value.clone(),
            "--api-key" => api_key = Some(value.clone()),
            _ => {
                return Err(format!(
                    "Unknown option '{}'. Use --help for usage.",
                    option
                ));
            }
        }
        index += 2;
    }
    Ok(Some((host, port, api_key)))
}

fn main() {
    let args: Vec<String> = env::args().collect();
    let (host, port, api_key) = match parse_args(&args) {
        Ok(Some(parsed)) => parsed,
        Ok(None) => return,
        Err(error) => {
            eprintln!("genos-api: {}", error);
            std::process::exit(2);
        }
    };

    let key = api_key.or_else(|| env::var("GENOS_API_KEY").ok())
        .or_else(|| env::var("GENOS_DEV_API_KEY").ok());
    let key = match validate_api_key(key) {
        Ok(key) => key,
        Err(error) => {
            eprintln!("genos-api: {}", error);
            std::process::exit(2);
        }
    };
    let mut auth = TenantAuth::new();
    auth.register_tenant("default_tenant", &key);

    let rate_limit: u32 = env::var("GENOS_API_RATE_LIMIT")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(100);
    let rate_window = env::var("GENOS_API_RATE_WINDOW_SECS")
        .ok()
        .and_then(|v| v.parse::<u32>().ok())
        .unwrap_or(10)
        .max(1);
    let refill_per_sec = rate_limit.div_ceil(rate_window).max(1);
    let limiter = RateLimiter::new(rate_limit, refill_per_sec);
    println!(
        "Starting GenOS REST API Server (OpenAI-compatible) on http://{}:{}",
        host, port
    );

    let addr = format!("{}:{}", host, port);
    if let Err(e) = start_server(&addr, auth, limiter) {
        eprintln!("Error starting GenOS API server: {}", e);
        std::process::exit(1);
    }
}

fn validate_api_key(key: Option<String>) -> Result<String, String> {
    let key = key.ok_or("Set GENOS_API_KEY or --api-key before starting the API.")?;
    if key.trim().len() < 32 || key.trim() == "sk-genos-dev-key" {
        return Err("The API key must be at least 32 characters and cannot use the development fallback.".into());
    }
    Ok(key)
}

#[cfg(test)]
mod tests {
    use super::validate_api_key;

    #[test]
    fn api_key_is_explicit_and_not_the_source_default() {
        for value in [None, Some(String::new()), Some("sk-genos-dev-key".into()), Some(" ".repeat(32))] {
            assert!(validate_api_key(value).is_err());
        }
        assert!(validate_api_key(Some("0123456789abcdef0123456789abcdef".into())).is_ok());
    }
}
