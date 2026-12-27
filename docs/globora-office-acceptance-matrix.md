# GLOBORA Office functional acceptance matrix

This document separates implemented behavior from the checks still required before calling a module production-ready.

## Current implementation in this branch

| Module | Implemented in code | Known gaps / acceptance tests still required |
|---|---|---|
| Sheets | XLSX/XLS import, multi-sheet in-memory editing, formula cells retained on XLSX export, cloud/local autosave | Formula evaluator supports a limited function/operator subset; XLSX formatting, charts, merged cells, validations and date styles are not round-tripped. Test large workbooks and formula recalculation in Excel/LibreOffice. |
| Writer | Text editing, DOCX text extraction import, DOCX export, local/cloud autosave | Import is text-only. Styles, tables, images, headers, footers, comments and pagination are not preserved. Round-trip fidelity is not complete. |
| Slides | Slide text editing, PPTX text extraction import, PPTX export, local/cloud autosave | Import is text-only. Themes, images, charts, transitions, notes and layout geometry are not preserved. Round-trip fidelity is not complete. |
| Cloud Drive | Private bucket upload, list, download, delete | Live test with multiple accounts, large files, interrupted uploads and retention is required. |
| Backup / Restore | Manual snapshot, checksum verification, read-back verification, safety backup before restore | No scheduled backup runner yet. Archive limit is 20 MB; restore rollback and large-drive backup behavior need fault-injection tests. |
| PDF Studio | Open PDF, page count, add text annotation to all or one selected page, export copy | Not a full PDF editor. No text editing, form filling, page rearrangement, redaction, signatures or image editing. |
| Mail | Existing server-side outbound send; separate inbound webhook work is tracked in PR #10 | Live send/receive requires Resend credentials, verified inbound domain/MX, webhook secret, active mailbox and delivery tests. |
| Database | User-owned tables/rows, CSV import/export, filtering and editable rows | Schema type validation, pagination beyond 1,000 rows, concurrent edits and two-user isolation need acceptance tests. |
| Accounting | Cloud ledger CRUD, search/filter, CSV export and currency-separated totals | No double-entry journal, chart of accounts, tax, reconciliation, invoices or audited financial reports. Test each currency and transaction type. |
| Forms | Form fields, required-field validation, saved responses and CSV export | Public/shareable respondent links, anonymous submissions, spam controls and response analytics are not included. |
| Calendar | Cloud event CRUD, search, timezone field, reminder preference and ICS export | Reminder preference is stored only; no notification scheduler or recurring-event expansion yet. ICS import and cross-calendar sync are not included. |

## Automated checks

The repository CI runs the Node unit test suite and Next.js production build. A green CI run is necessary but does not prove browser workflows, third-party delivery, account isolation, file-format fidelity or deployed production behavior.

Before release, test:
1. Two separate authenticated accounts cannot read, update, delete or restore each other's data.
2. Reload, sign-out/sign-in, browser restart and network interruption preserve committed changes.
3. Import → edit → export files open in current Microsoft Office and LibreOffice without losing supported content.
4. Backup download checksum matches; restore returns the saved state; a forced failure leaves the pre-restore safety backup usable.
5. Mail test messages are delivered and received through the configured Resend domain and appear once in the correct Inbox.
6. Calendar reminders actually notify on supported devices before advertising reminders as active.

## Deployment requirements

- Apply reviewed Supabase migrations through the project's migration workflow.
- Keep Supabase service-role keys, Resend API keys and webhook signing secrets server-only.
- Configure the Resend inbound webhook and verified domain before live inbound tests.
- Deploy to a preview first, run authenticated smoke tests, then promote only after acceptance checks pass.
- Keep Production unchanged while this branch remains a draft.

## Current branch scope

This branch improves Accounting and Calendar CRUD, adds DOCX/PPTX text import with explicit limitations, adds page-specific PDF annotations, scopes Database mutations to the authenticated owner, and adds Forms response CSV export. It does not claim full Office file-format fidelity or full completion of every module.
