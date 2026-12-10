use std::{env, io};

pub fn run() -> Result<(), Box<dyn std::error::Error>> {
    let mut args = env::args().skip(1);
    match args.next().as_deref() {
        Some("issue-credential") => {
            if args.next().is_some() {
                return Err(io::Error::other("unexpected command arguments").into());
            }
            let app_id = env::var("REALTIME_ISSUE_APP_NAME")
                .map_err(|_| io::Error::other("set REALTIME_ISSUE_APP_NAME to the app slug"))?;
            let credential = crate::modules::credentials::CredentialStore::new("keys").issue(&app_id)?;
            println!("{credential}");
            Ok(())
        }
        Some(command) => Err(io::Error::other(format!("unknown command '{command}'")).into()),
        None => Err(io::Error::other("no command provided").into()),
    }
}
