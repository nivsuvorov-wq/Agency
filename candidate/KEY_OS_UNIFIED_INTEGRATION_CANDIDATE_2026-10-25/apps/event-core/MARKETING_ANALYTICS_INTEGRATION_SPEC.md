# KEY OS V46.0 — KEY × K15 marketing attribution integration

Status: implementation candidate / internal only. This document describes the app-side data contract. It does not mean that Yandex Metrica, the external form provider, a backend, or any CRM API is connected.

## What is implemented in this candidate
- Inbound lead normalization accepts `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `yclid`, `landing_page`, `form_service`, `form_submission_id`, and `interest_type`, including camelCase aliases.
- The normalized marketing context preserves those fields through `keyBuildLeadContext`.
- `firstTouch` is write-once when an existing first-touch record exists; later attribution may update without replacing it.
- `lastPaidTouch` is updated when new paid attribution parameters are supplied.
- The marketing feedback bridge exposes attribution fields in its event payload.
- Regression assertions cover UTM normalization, external submission ID, and first-touch preservation.

## Canonical inbound payload
The external form integration should POST to a server-side adapter (not directly to localStorage) using a payload equivalent to:

```json
{
  "externalLeadId": "provider-lead-id",
  "formService": "provider-name",
  "formSubmissionId": "provider-submission-id",
  "receivedAt": "2026-10-17T10:00:00.000Z",
  "name": "Test contact",
  "phone": "+79990000000",
  "source": "yandex",
  "channel": "cpc",
  "utm_source": "yandex",
  "utm_medium": "cpc",
  "utm_campaign": "k15_brand",
  "utm_content": "brand_ad_01",
  "utm_term": "жк к15",
  "yclid": "provider-click-id-if-available",
  "landing_page": "https://example.test/k15",
  "property": "K15",
  "interest_type": "price",
  "interest": "Current price and layouts"
}
```

Use synthetic test values in QA. Never put phone, name, email, or other personal data in URL parameters or analytics event parameters.

## Logical CRM field mapping
| Canonical field | App-side field | Requirement |
|---|---|---|
| Contact name | `name` | Optional until supplied |
| Phone | `phone` | Optional until supplied; normalize consistently |
| Acquisition source | `source` / `leadContext.source` | Preserve raw origin where available |
| UTM source | `leadContext.utmSource` | Preserve exactly |
| UTM medium | `leadContext.utmMedium` | Preserve exactly |
| UTM campaign | `leadContext.utmCampaign` | Preserve exactly |
| UTM content | `leadContext.utmContent` | Preserve exactly |
| UTM term | `leadContext.utmTerm` | Preserve exactly |
| Click ID | `leadContext.yclid` | Preserve if supplied |
| Landing URL | `leadContext.landingPage` | Preserve without PII |
| Form provider | `leadContext.formService` / `externalFormService` | Provider identifier |
| Submission ID | `leadContext.formSubmissionId` / `formSubmissionId` | Idempotency key |
| Interest type | `leadContext.interestType` | Controlled vocabulary to be agreed |
| First touch | `leadContext.firstTouch` | Write-once attribution object |
| Last paid touch | `leadContext.lastPaidTouch` | Latest paid attribution object |
| Lifecycle status | `leadContext.status` / existing stage | Existing KEY workflow remains source of truth |

## Required integration behavior
1. External provider confirms successful submission or emits a signed/verified webhook.
2. A server-side adapter validates the request and maps the provider payload to this canonical contract.
3. The adapter deduplicates by provider + `formSubmissionId` (or another stable provider event ID), then creates/updates a contact and creates a distinct lead/interaction record in the production datastore.
4. The adapter stores attribution and provider event metadata; it must not depend on browser localStorage as a source of truth.
5. Only after confirmed success should the browser or server send the agreed conversion event to Yandex Metrica. Failed validation, server error, or unconfirmed form submission must not count as a successful lead.
6. Delivery retries must be idempotent. Log failure reason and retry state without logging unnecessary personal data.
7. Preserve first-touch data. Update last-paid-touch only when new paid attribution is present; direct visits must not erase prior paid attribution.

## Event names (proposed, not configured in Metrica)
- `k15_view_layouts`
- `k15_view_conditions`
- `k15_cta_click`
- `k15_lead_success`
- `k15_phone_click`
- `k15_messenger_click`

Section-view events must be triggered by actual section visibility; `k15_lead_success` only after confirmed success. These names require creation and verification in the actual Metrica counter.

## Release blockers / limitations
This app archive is a localStorage-only prototype and is explicitly `INTERNAL_ONLY`. Do not enter real client personal data or treat it as a production CRM. The updated app-side model is not a live CRM connector. Before production, implement server persistence, authentication and role-based access, audit and retention rules, backups/recovery, provider webhook/API verification, CRM mapping, monitoring, and end-to-end QA. The specific external form provider and the production datastore/CRM are still unidentified.
