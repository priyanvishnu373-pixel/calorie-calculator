# Calorie Calculator

A static website (one `index.html`). No build step needed.

## 1. Test locally
Open `index.html` in Chrome. For the camera, serve it on localhost:
`python3 -m http.server 8000` then visit http://localhost:8000

## 2. Put it on GitHub
1. Create a free account at github.com and click **New repository** (name: `calorie-calculator`, Public or Private).
2. Click **uploading an existing file**, drag in `index.html`, `style.css`, `app.js`, `vercel.json`, `README.md`, `.gitignore`, then **Commit changes**.

## 3. Deploy on Vercel
1. Sign in at vercel.com with **Continue with GitHub**.
2. **Add New → Project**, import `calorie-calculator`.
3. Framework Preset: **Other**. Leave build settings empty. Click **Deploy**.
4. You get a free `https://your-project.vercel.app` link. Every GitHub commit redeploys automatically.
5. Custom domain: Vercel project → **Settings → Domains**.

## 4. Turn on real features (edit the `CONFIG` block near the top of the script in index.html)
- **Contact form and payment details:** create a free form at formspree.io, paste its URL into `FORM_ENDPOINT`.
- **Google login:** Google Cloud Console → Credentials → OAuth client ID (Web). Add your Vercel URL under Authorized JavaScript origins. Use Google Identity Services with that client ID.
- **Facebook login:** developers.facebook.com → Create app → add Facebook Login → add your Vercel URL to valid domains. Use the Facebook JS SDK with your App ID.
- **Food recognition from photos:** build a small Vercel serverless function (`/api/food.js`) that receives the image, calls a vision AI with a secret key stored in Vercel **Environment Variables**, and returns `{"food":"Pizza"}`. Put `/api/food` in `FOOD_API_URL`.

## 5. Payments (UPI)
The plan buttons show a UPI QR code and a pay button for the ID in `CONFIG.UPI_ID`. UPI links cannot confirm payments automatically, so you must check your UPI app, match the transaction ID the customer submits, and activate their plan manually. For automatic confirmation, use a payment gateway such as Razorpay or Cashfree, which requires account verification (KYC).
Your UPI ID is visible to anyone who views the page.

## 6. Security checklist (do all of these)
- Turn on **two-factor login** for GitHub, Vercel, Formspree and your UPI app. Use unique passwords.
- Never put secret keys (AI, payment gateway) in `index.html` or `app.js`. Anything in these files is public. Keep secrets in Vercel **Settings → Environment Variables** and use them only in `/api` functions.
- `vercel.json` already sets strict headers: a Content Security Policy (blocks injected scripts), HTTPS-only, no framing, and camera allowed only for your own site. If you add a new service (Google login, analytics), add its address to the policy or it will be blocked.
- **Lock the QR script:** run `curl -s https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js | openssl dgst -sha384 -binary | openssl base64 -A` and add `integrity="sha384-RESULT"` to that script tag in `index.html`. Or download the file into your repo and change the tag to `/qrcode.min.js`.
- **Login is a demo.** The buttons do not verify anyone, so never put private or paid content behind them. For real login use Supabase, Auth0, Clerk or Firebase Auth and check the user on the server.
- **UPI payments:** always confirm the amount and transaction ID in your UPI app before activating a plan. The website cannot prove a payment happened.
- Turn on GitHub **Dependabot alerts** and **branch protection** on `main`. Review Formspree spam settings and enable its reCAPTCHA.
- Add a `/.well-known/security.txt` with an email where people can report problems.
