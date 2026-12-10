.PHONY: dev prod test demo publish

dev:
	node examples/prepare-dev.mjs
	cargo run

prod:
	cargo run --release

test:
	cargo test
	node --experimental-strip-types --test examples/client.test.ts