# CarbonFlow - Vercel deployment
1. Extract the ZIP and upload all its contents to the root of a new GitHub repository (including the dotfiles).
2. Import that repository in Vercel. Framework preset: Other; Node.js 24. The included vercel.json routes all API endpoints and UI through the same backend.
3. Create a managed PostgreSQL database (Neon via Vercel Marketplace or your own PostgreSQL provider). Add its connection string as DATABASE_URL in Vercel project environment variables. Schema tables initialize automatically; private documents are stored as BYTEA in the same database.
4. On your computer install Node.js 24; in the extracted folder run npm run owner -- your@email.com. Copy the printed CF_LOGIN_EMAIL, CF_LOGIN_VERIFIER and CF_SECRET_KEY into Vercel environment variables. Save the generated sign-in password privately. Never commit these values.
5. Deploy/redeploy. Open your Vercel URL and sign in. Open Settings to connect OpenAI and, optionally, Slack. For Slack register the exact new Vercel domain callback URL displayed in Settings.
6. Create a project via Inputs > Upload all five. Sample files under tests/fixtures/shortfall yield 4,000 forecast credits, 10,000 buyer commitment, 6,000 shortfall and USD 120,000 risk after source review.

This is the final v10 app source (deployed on ChatGPT Sites at commit 71f7ad2), with a separate Vercel/PostgreSQL portability layer. Vercel deployment and PostgreSQL connections require your own accounts and credentials; the Vercel environment has not been live-tested. Existing ChatGPT-hosted records do not automatically migrate. Local testing uses SQLite via npm test and npm start. The production source contains no credentials.
