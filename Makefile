.PHONY: dev prod test issue_credential

dev:
	cargo run

prod:
	cargo run --release

test:
	cargo test

issue_credential:
	@test -n "$(app_name)" || (echo "Usage: make issue_credential app_name=example_app" && exit 1)
	REALTIME_ISSUE_APP_NAME="$(app_name)" cargo run --quiet -- issue-credential
