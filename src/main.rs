mod cli;
mod modules;

#[tokio::main]
async fn main() {
    let _ = dotenvy::dotenv();
    if let Err(error) = run().await {
        eprintln!("realtime-engine: {error}");
        std::process::exit(1);
    }
}

async fn run() -> Result<(), Box<dyn std::error::Error>> {
    if std::env::args().nth(1).is_some() {
        cli::run()?;
        return Ok(());
    }
    modules::http::serve().await
}
