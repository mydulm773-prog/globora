# GLOBORA Documents quality and protected preview testing

## Document format behavior
- DOCX export uses the `docx` package and creates an OOXML `.docx` package.
- PDF export renders the editable page to a canvas and writes a PDF directly with jsPDF. It does not invoke the browser print dialog.
- DOCX import uses Mammoth to convert document content to editable HTML.
- PDF import extracts selectable text with PDF.js. Scanned/image-only PDFs need OCR and are not converted to editable text in this version.
- Complex Word page layout, floating objects, headers/footers, tracked changes and exact pagination may not round-trip perfectly. This is content conversion, not a full-fidelity Word renderer.

## Autosave
Autosave is currently local to the browser profile/device. It is not cloud sync and clearing browser site data can remove the saved draft. Do not store confidential documents on shared devices.

## Vercel Preview SSO
Preview protection remains enabled. Do not disable SSO globally.
1. In Vercel Project Settings → Deployment Protection, create a protection-bypass token intended for automated testing.
2. Add the token to GitHub repository Actions secrets as `VERCEL_AUTOMATION_BYPASS_SECRET`.
3. Run the Playwright workflow with `BASE_URL` set to the exact protected preview URL and the secret available to the job.
4. Keep the secret masked and never place it in source code, logs, screenshots, issue comments, or artifacts. Restrict the secret to trusted workflows/branches.
5. Without the secret, tests run against the local CI server and do not bypass preview SSO.

## Browser testing
The Playwright suite emulates Desktop Chrome and an Android Pixel viewport. This is browser automation, not a physical-device certification. For physical Android validation, open the protected preview on an actual Android device and test file picker/download permissions, storage persistence and large documents.

## Dependency security
The CI workflow refreshes the npm lockfile, runs `npm audit --audit-level=high`, builds the application, and runs the Playwright suite. Review any audit findings before accepting dependency changes; do not use `npm audit fix --force` without compatibility review.
