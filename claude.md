# Lumentis website (lumentis.ca)

Brief for anyone, human or agent, working on this site. Updated November 2026.

## Technical side
- Static HTML/CSS/JS, no build step. GitHub repo `Lumentis-brain-trails/lumentis-website`,
  deployed by Netlify from `main` (`netlify.toml`, `publish = "."`).
- Pages: `index.html` (one-pager), `privacy.html`, `download.html` (see below). Styles in `assets/css/`, script in
  `assets/js/main.js`, fonts self-hosted in `assets/fonts/` (Manrope, IBM Plex Mono),
  images in `assets/img/`. Icons, manifest, `robots.txt`, `sitemap.xml` at the root.
- No cookies, no analytics, no external services: keep it that way, or update the
  privacy policy (Cookies section) in the same change.
- Contact form: Netlify Forms, form name `contact`, fields `name`, `email`, `subject`,
  `subject-other`, `message`, honeypot `bot-field`. It is POSTed url-encoded to `/`;
  messages land in Netlify → Forms and in the notification emails set there. It only
  works on Netlify, not on a local server.
- To preview locally: `python3 -m http.server 8765` in the repo root.
- Changes go through a pull request to `main`; merging deploys. Rollback = revert the
  merge commit (or publish the previous deploy in Netlify).

## The protected download (`download.html`)
- A page for invited people to download the Braintrails app for Android with a password.
  It is not linked from the site and asks search engines not to list it.
- The site is static and this repository is public, so the file is not "hidden behind"
  anything: it is **encrypted with the password** (`tools/protect-download.mjs`, AES-GCM,
  key by PBKDF2) and only the encrypted parts are here, under `downloads/<slug>/`. The page
  (`assets/js/download.js`) asks for the password, opens the parts in the browser and hands
  over the file. The password is never sent anywhere.
- The password is in `.env-download-apk` at the repository root, on the machine of whoever
  made it: git ignores it and Netlify never sees it. Never commit it, an `.apk` or any
  unencrypted file (`check_site.py` refuses them). Whoever has the password can open every
  copy of the parts made with it, so a leaked password means a new one **and** a new file.
- New version of the app, or new password (delete the file first, then `password`):
  ```bash
  node tools/protect-download.mjs password        # only when there is none
  node tools/protect-download.mjs protect path/to/app.apk braintrails-android \
    --name BrainTrails-<version>.apk --label "Braintrails for Android, preview <version>"
  node tools/check-download.mjs braintrails-android   # the page's own code opens it
  ```
  then a pull request with the changed `downloads/` folder. Each version adds its size
  (about 36 MB) to the repository's history.
- `download.html?file=<slug>` serves another folder of `downloads/`, with the same password.
- `node tools/check-download.mjs` (no argument) is the self-test CI runs.

## Business and vision
- **Lumentis** (Lumentis Analytics Inc., Vancouver) is the company: brain training on
  wearable EEG, across the conditions where the brain can be trained. A headband's
  signal becomes a map of each person's brain states (embeddings from an EEG
  foundation model arranged by topology into a landscape), with reproducible
  indicators a clinician can read between visits.
- **Braintrails** is the first app: cognitive training for mild cognitive impairment
  (Easy = guided exercises without a headband; Premium = neurofeedback with an EEG
  headband). The app lives at https://www.braintrails.online (Log in / Create an account).
  More apps for other conditions may follow; they share the same platform and
  clinician dashboard.
- Long term: numerical biomarkers of neural activity, "a blood test for the brain".
- First trial: 48 adults with MCI, 8 weeks of home sessions, double-blind,
  sham-controlled, with a neuroscience lab in Victoria.
- Data science consulting continues alongside (services listed in the Consulting section).

## Brand and design
- Dark ground (`#07090e`), pastel rainbow accents: cyan `#60d8e8`, amber `#f9ba4a`,
  pink `#ff9cce`, violet `#a082ee`.
- Lumentis mark: the trefoil knot (from the original logo) redrawn in SVG with the
  rainbow along the strand; defined once as `<symbol id="orb">` in each page and in
  `assets/img/favicon.svg`. The original logo sources stay in `images/`.
- Braintrails keeps its own mark (`assets/img/braintrails-mark.svg`), used only on the
  Braintrails app card.
- The brain landscape is our embedding landscape: height = time spent in each region,
  plus the trail. Never show EEG bands (alpha/beta/theta) or Hz.
- Animations stay; they respect `prefers-reduced-motion`. Mobile menu is a burger icon.
- Site copy is in English.

## Team
- Andrea Marino, PhD, CEO and Founder (andrea@lumentis.ca; education, awards and
  experience are in the Team section and in `CV_marino.pdf`).
- Gabriella P., PhD, Co-founder and CPO (shown as "Gabriella P., PhD").
- Alessio A., PhD, Co-founder and CTO (shown as "Alessio A., PhD").

Office: 329 Howe St, Unit 272, Vancouver BC V6C 3N2, Canada.
