# realtime-engine

Standalone headless realtime gateway. The first implementation milestone provides HTTP bootstrap checks and app-scoped credential issuance. Realtime transport and event routing are described in `docs/` and will be implemented in later milestones.


## Run the HTTP service

Set `GATEWAY_BIND` to change the listener. It defaults to `0.0.0.0:8080`.

```sh
make dev
```

The local endpoints are `http://127.0.0.1:8080/`, `http://127.0.0.1:8080/health`, and `http://127.0.0.1:8080/v1/apps/current`.

## Issue an app credential

```sh
make issue_credential app_name=example_app
```

The command prints a credential once and stores its verification record in `keys/example_app.pem`. Run it again to rotate the app credential. Copy the printed value into the BFF environment.


## BFF or app environment

REALTIME_ENGINE_URL=http://127.0.0.1:8080
REALTIME_APP_ID=example_app
REALTIME_ENGINE_HEALTH=http://127.0.0.1:8080/health
REALTIME_CREDENTIAL_KEY=******

## Postman check

Check `GET /` and `GET /health` without credentials. For `GET /v1/apps/current`, send `X-Realtime-App-Id: example_app` and `Authorization: Bearer <REALTIME_CREDENTIAL_KEY>`. A valid pair returns the app ID. Missing, invalid, rotated, or mismatched credentials return `401`.
