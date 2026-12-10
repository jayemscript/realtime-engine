# realtime-engine
standalone headless websocket gateway service with support of socket.io It routes arbitrary JSON between trusted backend publishers and authenticated client connections.  It keeps connection state in memory or redis and does not store events or call application services.


# ENVIRONMENT CONFIGURATION
Variable	Default	Purpose
GATEWAY_BIND	0.0.0.0:8080	HTTP listener address
GATEWAY_NAMESPACES	required	Namespaces served by this instance
GATEWAY_HEARTBEAT_INTERVAL_SECS	15	Server JSON heartbeat interval
GATEWAY_CLIENT_TIMEOUT_SECS	30	Maximum time without a client pong
GATEWAY_AUTH_TIMEOUT_SECS	5	Time for the first authentication message
GATEWAY_SUBSCRIPTION_TIMEOUT_SECS	5	Time to set the initial subscription list
GATEWAY_DRAIN_SECONDS	5	Graceful shutdown window
GATEWAY_MAX_CONNECTIONS	10000	Maximum concurrent WebSocket connections
GATEWAY_OUTBOUND_QUEUE	64	Per-connection queued event limit
GATEWAY_MAX_CONTROL_BYTES	16384	Maximum WebSocket message and frame size
GATEWAY_MAX_PUBLISH_BYTES	65536	Maximum encoded event body size


# BFF OR APP .env

REALTIME_NAMESPACE=example-app
REALTIME_ISSUER=application-backend
REALTIME_AUDIENCE=realtime:example-users
REALTIME_CREDENTIAL_KEY=**********
