# KEY OS — identity provider evaluation

**Status:** HISTORICAL RESEARCH / OWNER-DECIDED NATIVE KEY OS EMPLOYEE ACCOUNTS; EXTERNAL IDP NOT REQUIRED FOR FIRST SLICE / PUBLIC — INTERNAL_PRODUCT / NOT_PRODUCTION_READY  
**Date:** 2026-10-31

## 1. Conclusion

No identity provider is selected. First preference is to reuse an existing, centrally administered employee identity provider if it passes the acceptance criteria. If none exists, compare Yandex Identity Hub and self-hosted Keycloak using the same synthetic proof-of-concept. Microsoft Entra ID is conditional on an existing active tenant and separate commercial/legal verification.

This document is a research note, not a vendor selection, procurement approval or production design.

## 2. Do not confuse Yandex 360 and Yandex Identity Hub

Yandex Identity Hub is the identity-provider product. Its documentation describes OIDC applications for external services, including server-backed Web Application clients. Access to an OIDC application can be assigned to named users or groups.

Yandex 360 for Business SSO is a different flow: Yandex 360 is the service provider and federates to an existing identity provider using SAML 2.0. Its setup requires an existing IdP, a connected domain and an eligible tariff. This does not make Yandex 360 itself the OIDC IdP for KEY OS.

Official documentation:
- https://yandex.cloud/ru/docs/organization/concepts/applications/oidc
- https://yandex.cloud/ru/docs/organization/operations/applications/oidc-create
- https://yandex.ru/support/yandex-360/business/admin/ru/sso/setup

## 3. Candidate shortlist

| Candidate | Verified protocol facts | Fit and unresolved checks |
|---|---|---|
| Existing corporate IdP | Depends on the actual product/tenant; verify official documentation | Evaluate first. Confirm ownership, OIDC/SAML, stable issuer/subject, MFA, provisioning/offboarding, support, data location and contract |
| Yandex Identity Hub | Official docs describe OIDC apps, Web Application type, discovery metadata and explicit user/group assignment | Worth a PoC if the agency has or will operate a Yandex Cloud organization. Verify actual region, MFA/authentication policy, user lifecycle, logout/revocation, support, cost and data processing |
| Keycloak self-hosted | Official docs describe a fully compliant OIDC provider with discovery, authorization, token, user-info, logout, signing-key and introspection endpoints | Worth a PoC if the agency can own secure hosting, patching, backup/restore, monitoring, MFA, admin separation and incident response. It is not automatically cheaper after operator time |
| Microsoft Entra ID | Microsoft documents OIDC discovery, tenant-scoped endpoints and authorization-code flow with PKCE | Conditional on an existing active tenant. This research does not verify commercial availability, licensing, support or legal suitability for this agency |
| Native KEY OS accounts | No external IdP dependency | Last resort: KEY OS would own password security, MFA, recovery, abuse prevention and support |

Yandex Cloud documentation served for Kazakhstan notes that some Identity Hub functionality is available only in the Russia region; check the actual tenant's region rather than assuming availability.

Sources:
- Yandex Identity Hub OIDC: https://yandex.cloud/ru/docs/organization/concepts/applications/oidc
- Yandex OIDC application creation: https://yandex.cloud/ru/docs/organization/operations/applications/oidc-create
- Yandex regional note: https://yandex.cloud/ru-kz/docs/organization/concepts/applications/oidc
- Keycloak OIDC endpoints: https://www.keycloak.org/securing-apps/oidc-layers
- Microsoft OIDC: https://learn.microsoft.com/en-us/entra/identity-platform/v2-protocols-oidc
- Microsoft authorization code + PKCE: https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow

## 4. Provider acceptance criteria

A candidate is eligible only if the actual tenant/configuration demonstrates:

1. Stable issuer and immutable subject; bind accounts by `(issuer, subject)`, never email alone.
2. Server-side web application integration and a maintained protocol library.
3. Exact issuer, audience, signature/algorithm, expiry, state, nonce, redirect URI and signing-key rotation validation.
4. Tenant restriction and controlled employee provisioning.
5. MFA, recovery and offboarding policy; KEY OS role remains sourced from KEY OS employee records.
6. Reliable logout/revocation and clear provider-outage behavior.
7. Data location, subprocessors, retention, contract and legal/privacy review.
8. Secret storage outside Git and browser storage; rotation tested.
9. Backup/recovery, support escalation and accountable operations owner.
10. Full cost: licence + hosting + backup + monitoring + maintenance + operator time.
11. Export/exit path that does not change KEY OS employee IDs or resource permissions.

## 5. Synthetic proof-of-concept

Use one manager, two agents, one unprovisioned external account and one deactivated KEY OS user. Test successful login; wrong issuer/tenant/audience/signature; expired/replayed response; same email with different subject; email change for same subject; inactive employee denial; MFA; logout and revoke-all; signing-key rotation; provider outage; and absence of tokens/secrets in logs, URLs, audit or browser storage.

Stop if the provider cannot restrict the tenant, keep stable subject identity, support controlled offboarding, revoke sessions, or pass the resource-scope tests. A provider limitation must not weaken the KEY OS principal or authorization contract.

## 6. Decision status and sequence

1. Inventory the employee identity system actually used by the agency.
2. Evaluate that system first if it is centrally administered and meets section 4.
3. If not, compare Yandex Identity Hub and Keycloak with the same PoC; include Entra only if an existing tenant is confirmed and commercial/legal checks pass.
4. Select only after total cost, operating owner, data/contract review, failure modes and exit path are documented.
5. Implement the chosen adapter behind the provider-neutral Event Core interface.

- D-03 identity/session authority: OPEN — no provider selected.
- D-04 trusted principal: proposed contract exists; approval still required.
- D-05 action permissions: partially decided.
- D-01 Event Core as sole CRM backend: owner-approved.
- Release remains `INTERNAL_ONLY`.


## Superseding first-slice identity decision — 2026-12-24

The owner selected native KEY OS employee accounts for the first slice: administrator-provisioned accounts, immutable assigned username as login identity, optional work email metadata, employee-set password through one-time activation, and no external SSO/identity-provider dependency. The Yandex Identity Hub / Keycloak / Entra shortlist and provider PoC sequence above remain historical research only; they are not an active implementation decision or release dependency. This does not close credential recovery, account lifecycle, session revocation, production configuration or security acceptance. Product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.
