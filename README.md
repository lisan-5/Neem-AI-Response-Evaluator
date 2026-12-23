# Neem

A browser-based comparison of two sets of AI responses. The landing page demo uses 25 fictional customer support cases. The separate three-case example in the editor runs the bundled MiniLM model.

## Compare two prompts

Open /#compare, sign in and load the returns example. Save the set to reuse its questions and instructions. Each question costs one of five daily attempts. Two independent Gemini calls generate answers without the reference. A separate Gemini call checks both against it. Inspect the reasons before accepting a score. These checks do not verify external facts.

A completed comparison saves to your account. Open /#history to filter by project, reopen a set or compare candidate pass rates. Trends group runs by project, set name, ordered questions and references, and model. Manual runs still use the local editor. Pro and Team accept early access requests only.

Run node tests/compare.mjs after building with Supabase client settings. It uses intercepted responses for the authenticated browser flow. Unit tests cover the server calls and quota boundary.

## Enable account features on Vercel

1. Apply [the migration](supabase/migrations/202612230001_neem.sql) once in the Neem Supabase project. It creates private snapshots and a daily review counter. Apply the [workspace migration](supabase/migrations/202612230003_workspace.sql) for saved sets and usage.
2. Enable email and password sign-in with signup confirmation turned off. Set the Supabase Auth site URL to https://neem-ai.vercel.app and allow the deployment origin for confirmation redirects.
3. The production hostname uses the publishable client configuration in src/project.js. Other deployments need VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY. Never use an admin key in the client.
4. Set GEMINI_API_KEY in Supabase Edge Function secrets and deploy the review function. The Vercel endpoint forwards the session to that function. The authenticated database RPC checks access and reserves quota. For an independent deployment, set GEMINI_API_KEY on the server alongside the two Supabase variables to use direct scoring instead.
5. Create an account at /signup and verify that Run history opens immediately. Choose Save to cloud on an evaluation. Open the snapshot in another signed-in browser to verify it. Sign out and reload on shared devices to clear open copies.

Gemini reviews are optional and transient. Each request reserves one attempt before contacting Google, including failed requests. The limits reset at midnight UTC and allow five attempts per user and 100 across the project. Local scoring works without these settings.

## Account pages

Use /signup and /login for email accounts. /forgot-password requests a recovery email. Signup creates a session immediately. Treat the address as unverified. Supabase redirects recovery links to /reset-password. The /confirm route remains available for existing confirmation links. Configure a custom SMTP sender for password resets outside the Supabase project team.

Run node tests/auth.mjs after building to check the account pages with simulated email responses. This does not test inbox delivery.

## Run locally

Use Node.js 22.16 or later and npm. On Windows, run these commands in the project folder.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the local address printed in the terminal. Choose **Start evaluating**, **Load example**, then **Run evaluation**. Look at the third case. The answer is close in meaning but changes a delivery estimate. Record your review, then export the report.

- **npm run build** creates the web assets in `dist/`. Run **npm start** to serve them with the waitlist API. The homepage uses Supabase for plan requests.
- **npm test** runs the scoring, API collector and waitlist tests. **node tests/waitlist-browser.mjs** checks the pricing form with intercepted submissions.
- **npm run test:browser** runs Chrome against a temporary preview of the last production build. Install Chrome first. The browser test saves screenshots to `qa-results/`.

## Early access

Apply supabase/migrations/202612230002_access.sql after the account migration. The homepage calls request_neem_access to save one request per email and plan. Read the private submissions as a project administrator in the neem_access_requests table. The form collects no payment.

Set the destination email in neem_private.access_recipient to enable FormSubmit alerts. Only the plan and dashboard instructions go to the relay. Confirm the provider activation email if prompted. A notification_id indicates a queued request, not inbox delivery. Check the table directly for missed requests. The database limits new submissions to 30 per ten minutes across the site.

## Legacy local waitlist

The standalone Node endpoint accepts only the visitor's email and an empty bot trap at `POST /api/waitlist`. Evaluation data always stays separate. The server saves the address and time to SQLite before confirming the signup. Repeat submissions of the same address do not create more entries. An in-process worker forwards the address and time to FormSubmit with the subject **Neem waitlist signup**. Failed requests remain queued with increasing delays up to one day. The server must be running for retries. An ambiguous timeout may lead to duplicate email notifications.

The recipient is configured in `.env.local` using `NEEM_WAITLIST_TO`. Keep this file and the database private. The email provider requires one-time inbox activation. If needed, run `npm run waitlist -- activate` to request it, then confirm the message from FormSubmit. A relay acceptance indicates submission to the provider, not confirmed inbox delivery.

- `npm run waitlist` shows totals. `npm run waitlist -- list` prints subscriber addresses and relay status locally. Treat the output as private.
- For deployment use one running Node process with a persistent writable disk. Supply `NEEM_WAITLIST_TO` and `NEEM_PUBLIC_URL` (the public site origin) on the host. Use `NEEM_DATA_DIR` for a private persistent folder outside the served files, defaulting to `.neem-private`. Keep the database out of `public` and `dist`. The Node server defaults to 127.0.0.1 on port 3000. Configure HOST and PORT for the host as needed. Use HTTPS for the public site and configure rate limits at the proxy if applicable.
- If the domain changes, verify activation on that domain before announcing the waitlist. The app does not send automated marketing messages to subscribers.

## Evaluation

Use one row per prompt. Import up to 100 rows from a UTF-8 CSV under 2 MB with columns `prompt,reference,baseline,candidate`. Every field is required. Each field accepts at most 4,000 characters. Semantic checks require answers and references to fit within 256 tokens each including special tokens. For missing responses, record an explicit marker such as [no response] in the input.

The optional local save uses browser storage on the current origin. Only save non-sensitive data on trusted devices. Runs kept in memory disappear on reload. Local scoring makes no third-party model calls. Optional Gemini reviews send the selected prompt, reference and candidate to Google. The worker fetches model assets from the same origin on demand.

For research use, keep your original dataset, model IDs, prompts, decoding settings and independent labels. The browser export preserves raw scores and human review separately. For spreadsheet safety, CSV export prefixes formula-like cells with an apostrophe. Inspect those cells before reusing exported data as an input.

## Optional API collection

The Node helper queries two model IDs at one Chat Completions compatible endpoint. It sends the prompt only, once per model per case. A response must have text in `choices[0].message.content`. The helper runs outside the browser. It is optional and requires a provider or a local model server that you configure.

1. Start with `examples/questions.csv` or supply a file with prompt and reference columns.
2. Set these environment variables in the current shell. Replace the example endpoint and model names with ones you control. If the endpoint requires authentication, supply NEEM_API_KEY via your local secret manager. Never put the key in frontend code or use a VITE_ prefix.
3. Check the dry run and only use --send if you want the prompts sent to that endpoint. The provider may charge for each request. The script will not overwrite an existing file.
4. Import the resulting CSV from **New evaluation**. For the included short questions, choose **Exact match**.

```powershell
$env:NEEM_ENDPOINT = "http://127.0.0.1:8080/v1/chat/completions"
$env:NEEM_BASELINE = "model-a"
$env:NEEM_CANDIDATE = "model-b"
npm.cmd run collect -- examples/questions.csv answers.csv
# Optional live collection after checking your configuration
npm.cmd run collect -- examples/questions.csv answers.csv --send
```

## Model and limitations

The browser uses ONNX Runtime Web, a Hugging Face tokenizer, and the Apache-2.0 [Xenova quantization](https://huggingface.co/Xenova/all-MiniLM-L6-v2) of [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2). The worker mean-pools token embeddings and compares unit vectors. The answer passes when cosine similarity reaches the selected threshold. The default 0.80 is illustrative. Calibrate it on a separate labeled set. This is designed for short English answers. Similarity cannot establish truth, safety, multilingual performance or task completion. Number warnings look for differing numeric strings and can miss swapped values or amounts spelled out in words.

The app does not yet support continuous sync, automatic test generation, scheduled monitoring or billing. See ARTWORK.md for the hero artwork prompt and public/model/ for model attribution and license.
