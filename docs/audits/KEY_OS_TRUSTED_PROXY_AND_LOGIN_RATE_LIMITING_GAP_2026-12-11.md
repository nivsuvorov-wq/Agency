# KEY OS — trusted proxy and login rate-limit topology gap

**Date:** 2026-12-11  
**Status:** source-level blocker identified; no production topology approved  
**Scope:** Event Core employee login, Local Admin BFF and future single-agency HTTPS access

## Executive finding

The current source is safe for loopback-only development, but it is not yet a complete multi-user reverse-proxy topology. Do not expose it publicly or weaken the existing loopback checks to make it appear deployable.

There is a specific rate-limit consequence: Event Core derives the login client key from the TCP peer address only. If all employees reach Event Core through one Local Admin BFF or one reverse proxy, Event Core sees the same peer address for all of them. The PostgreSQL limiter deliberately consumes three HMAC buckets — username, client key, and username/client pair — so the shared client bucket can throttle unrelated employees together.

## Source evidence

1. `apps/event-core/server/src/first-slice-runtime-config.mjs` exports `resolveSocketClientKey(request)`. It returns only `request.remoteAddress`; it deliberately ignores forwarding headers and states that proxy trust needs a separately reviewed resolver.
2. `apps/event-core/server/src/login-rate-limiter.mjs` atomically consumes three buckets: normalized username, trusted client key, and username/client pair. The client bucket is global to the observed TCP peer.
3. `apps/event-core/server/src/employee-login-runtime.mjs` injects this resolver into the login and MFA HTTP handlers.
4. `apps/local-admin/src/server.mjs` binds to loopback, accepts only local Host/peer combinations and currently allows browser Origin only for loopback hostnames and its own port.
5. `apps/local-admin/src/event-core-auth-proxy.mjs` requires the Event Core upstream URL to be loopback-only and forwards the configured Event Core Origin, session cookie and CSRF token. It does not forward a separately authenticated client identity.
6. Event Core's allowed browser origins are strict HTTPS origins. The Local Admin BFF and Event Core therefore have useful local boundaries, but no approved public-edge contract joins them.

## Required design before multi-user exposure

- Keep Event Core and Local Admin bound to private/loopback interfaces; do not bind either directly to the public internet.
- Select and document one trusted HTTPS edge/reverse-proxy topology for the single agency.
- The edge must strip any client-supplied forwarding/client-key headers and set its own trusted client-address value.
- Local Admin/Event Core may consume that value only when the immediate TCP peer is an explicitly trusted proxy. Do not trust arbitrary `X-Forwarded-For`, `X-Real-IP` or custom headers.
- If the BFF remains in the request path, define an authenticated/private BFF-to-Event-Core client-key propagation contract. Event Core must accept it only from the trusted BFF peer; direct callers must not be able to spoof it.
- Validate the public HTTPS Origin against an exact configured origin; do not replace the current loopback checks with a hostname wildcard.
- Preserve all three login rate-limit buckets unless a separately reviewed policy changes them. Test both independent users behind the proxy and repeated attacks against one account/source.
- Add integration tests for direct-peer rejection, trusted-proxy acceptance, forged-header rejection, shared-source throttling, per-user throttling, and Origin/CSRF failures.

## Release boundary

This is a design and acceptance gate, not permission to enable public access. The current product remains `INTERNAL_ONLY`; synthetic data only. No reverse-proxy trust code, public-origin support, production deployment, database migration or live data access was added by this audit.

## Next action

Before implementing any trusted-proxy mode, settle whether the production request path is:
1. browser → HTTPS edge → Event Core API directly, with Local Admin static UI served separately; or
2. browser → HTTPS edge → Local Admin BFF → private Event Core.

Do not mix both models or forward client identity through an unreviewed header.


## Current-main status — 2026-12-24

The loopback-only boundary described above remains in force on main: Event Core derives the login client key from the TCP peer address, ignores forwarded identity headers, and Local Admin requires a loopback Event Core upstream. No trusted public-edge/forwarded-client contract has been approved or implemented. Do not expose either service directly or weaken the loopback check. MFA remains owner-deferred; this gap is not permission to enable public access. Current product label: PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

## Owner-approved topology decision — 2026-12-27

The owner selected **browser → trusted HTTPS edge/reverse proxy → Local Admin BFF → private Event Core**. The direct browser → Event Core API topology is not the selected first-agency path.

### Required trust chain

1. **Internet → edge:** the HTTPS edge is the only public ingress and terminates TLS. It must remove all inbound client-supplied forwarding and identity headers, then set one canonical client-address value.
2. **Edge → Local Admin:** Local Admin must validate the immediate TCP peer against a narrow, explicitly configured edge-peer allowlist before consuming the canonical client address. Require one canonical IP value; reject missing, malformed, duplicate or chained forwarding values. Host/Origin values do not establish proxy trust.
3. **Local Admin → Event Core:** Event Core remains on a private network and accepts application traffic only from the trusted BFF peer/network. The BFF replaces browser Origin with the exact configured public HTTPS origin. Forwarded client identity must use a separate authenticated BFF-to-Event-Core contract (request-bound signature or mutually authenticated transport); a plain custom header is never trusted.
4. **Event Core login limiter:** preserve username, client-address and username/client-pair HMAC buckets. Acceptance must prove distinct users behind the same edge are not collapsed into one client bucket, while repeated attempts from one client/account remain bounded.
5. **Browser security:** Local Admin validates only the exact configured public HTTPS Origin in edge mode. Preserve session cookies, CSRF checks, same-origin behavior and explicit route allowlists. No wildcard Origin, permissive CORS or public Event Core route.

### Inputs still unresolved (must not be guessed)

- Edge product/provider and exact trusted peer CIDRs.
- Exact public hostname and HTTPS Origin.
- Private BFF-to-Event-Core network boundary.
- Selection and lifecycle for BFF-to-Event-Core authentication (request-bound signature with separately provisioned secret, or mutual TLS).
- Health checks, timeouts, sanitized monitoring and operational ownership.

### Implementation boundary

The owner decision approves the architecture only. It does not approve any particular provider, hostname, CIDR, secret/certificate, production configuration or deployment. Keep the existing loopback/private-only source boundary until the trusted-peer and authenticated propagation contracts are implemented with negative tests. No forwarding header may be trusted merely because the request contains the approved public Origin.

