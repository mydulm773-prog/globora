# GLOBORA Office functional acceptance matrix

This document separates implemented behavior from the checks still required before calling a module production-ready.

## Current implementation in this branch

| Module | Implemented in code | Known gaps / acceptance tests still required |
|---|---|---|
| Sheets | XLSX/XLS import, multi-sheet in-memory editing, formula cells retained on XLSX export, cloud/local autosave | Formula evaluator supports a limited function/operator subset; XLSX formatting, charts, merged cells, validations and date styles are not round-tripped. Test large workbooks and formula recalculation in Excel/LibreOffice. |
| Writer | DOCX package retained on import; paragraph text editor; export updates the original `word/document.xml` while retaining the rest of the DOCX ZIP package; local/cloud autosave includes the source package | Tables, embedded media, styles, headers, footers, relationships and section/page settings are retained as package parts. Text is mapped paragraph-by-paragraph and distributed across existing runs to retain much of the run styling. The plain-text editor cannot faithfully edit rich inline objects, tracked changes, comments, footnotes/endnotes, text boxes or header/footer text; added paragraphs inherit the last paragraph's structure. Large source files may exceed browser storage/database row limits. Microsoft Word/LibreOffice round-trip and visual-fidelity tests are still required; do not claim 100% fidelity. |
| Slides | Slide text editing, PPTX text extraction import, PPTX export, local/cloud autosave | Import is text-only. Themes, images, charts, transitions, notes and layout geometry are not preserved. Round-trip fidelity is not complete. |
| Cloud Drive | Private bucket upload, list, download, delete | Live test with multiple accounts, large files, interrupted uploads and retention is required. |
| Backup / Restore | Manual snapshot includes all paginated Cloud Drive objects plus Office records; SHA-256 verification, read-back verification, account-bound restore validation, and safety backup before restore; restore tracks newly uploaded Drive objects and removes them if a later restore step fails; backup archive cap raised to 100 MB with up to 70 MB of binary Drive data and a 120 MiB Storage bucket limit | Rollback cleanup is best-effort if Storage itself is unavailable; database commit + binary object restore is not a single cross-service transaction. Manual backups cap total binary Drive data at 70 MB, individual files at 50 MB, and the compressed-free JSON archive at 100 MB; larger accounts must split/remove files or use a future multipart backup. An opt-in live Supabase smoke test now exercises real private-bucket backup upload/download, binary file restore/re-download, authenticated Restore RPC read-back, checksum verification, and a real Storage API upload failure followed by cleanup. It requires a dedicated disposable account and repository secrets; it does not replace a full interactive browser acceptance test. Storage cleanup remains best-effort if Storage itself is unavailable. |
| PDF Studio | Open PDF, page count, add text annotation to all or one selected page, export copy | Not a full PDF editor. No text editing, form filling, page rearrangement, redaction, signatures or image editing. |
| Mail | Existing server-side outbound send; separate inbound webhook work is tracked in PR #10 | Live send/receive requires Resend credentials, verified inbound domain/MX, webhook secret, active mailbox and delivery tests. |
| Database | User-owned tables/rows, CSV import/export, filtering and editable rows | Schema type validation, pagination beyond 1,000 rows, concurrent edits and two-user isolation need acceptance tests. |
| Accounting | Cloud ledger CRUD, search/filter, CSV export and currency-separated totals | No double-entry journal, chart of accounts, tax, reconciliation, invoices or audited financial reports. Test each currency and transaction type. |
| Forms | Form fields, required-field validation, saved responses and CSV export | Public/shareable respondent links, anonymous submissions, spam controls and response analytics are not included. |
| Calendar | Cloud event CRUD, search, timezone field, reminder preference and ICS export | Reminder preference is stored only; no notification scheduler or recurring-event expansion yet. ICS import and cross-calendar sync are not included. |

## Automated checks

The repository CI runs the Node unit test suite and Next.js production build. A separate manual workflow (`GLOBORA Office live backup smoke test`) runs authenticated real Supabase Storage and Restore RPC checks. It must only use a dedicated disposable account with zero existing Office rows; never use a personal or production account. A green unit/build CI run alone does not prove browser workflows, third-party delivery, account isolation, file-format fidelity or deployed production behavior.

Before release, test:
1. Two separate authenticated accounts cannot read, update, delete or restore each other's data. Verify the Supabase RLS policies for `globora_office_files` and `user_backup_records`, plus Storage object policies for both buckets; client-side `user_id` filters are not a security boundary.
2. Reload, sign-out/sign-in, browser restart and network interruption preserve committed changes.
3. DOCX fixture: import, edit paragraphs before/after multi-run styled text, tables and images, export, reopen in Microsoft Word and LibreOffice, and compare package parts plus visual layout. XLSX fixtures: multiple sheets, formulas, styles, merged cells, date formats, validations, charts, hidden sheets and large ranges; edit/export/reopen in Excel and LibreOffice and compare values, formulas and formatting. PDF fixtures: verify text extraction, selectable text editing, forms, annotations, page operations and export/reopen; do not label the annotation overlay as text editing.
4. Run the manual `GLOBORA Office live backup smoke test` workflow with a dedicated empty test account. It performs real private Storage backup upload/download with SHA-256 verification, restores and re-downloads a binary Drive file, calls the authenticated Restore RPC and reads the restored row back, then forces a real Storage API upload failure and verifies cleanup removed the earlier uploaded object. Separately test the interactive browser workflow, >200-file pagination, cleanup failure reporting, account switching, and safety-backup recovery.
5. Mail test messages are delivered and received through the configured Resend domain and appear once in the correct Inbox.
6. Calendar reminders actually notify on supported devices before advertising reminders as active.

## Deployment requirements

- Apply reviewed Supabase migrations through the project's migration workflow.
- Keep Supabase service-role keys, Resend API keys and webhook signing secrets server-only.
- Configure the Resend inbound webhook and verified domain before live inbound tests.
- Deploy to a preview first, run authenticated smoke tests, then promote only after acceptance checks pass.
- Keep Production unchanged while this branch remains a draft.

## Current branch scope

This branch improves Accounting and Calendar CRUD, adds source-package-preserving DOCX paragraph editing/export (with explicit rich-content limitations), retains the existing text-only PPTX import/export, adds page-specific PDF annotations, scopes Database mutations to the authenticated owner, and adds Forms response CSV export. It does not claim full Office file-format fidelity or full completion of every module.
