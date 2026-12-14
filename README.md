# VibeWithSreeja

Live site: https://jagadish030.github.io/demo-sing/

A motion-heavy personal site for Sreeja, a singer sharing reels and YouTube Shorts.
Two complete themes (Dream and Neon), a WebGL silk ribbon, a scroll-played monsoon scene, liquid photos and more.

## Run it

Double-click **Open site.cmd**. It installs what's needed the first time, then opens the site in your browser.
Keep that window open while you look at the site; close it to stop.

Or from a terminal:

```
npm install
npm run dev
```

Opening `index.html` directly does not work: the page is source code that the dev server (Vite) assembles on the fly.

## Edit content

- Email and phone: `index.html`, search for `EDIT`
- Reel titles and gallery captions: top of `src/main.js`
- Link preview address: `VITE_SITE_URL` in `.env` (already set to the GitHub Pages address)

## Publishing

Every push to `main` rebuilds and publishes the site to GitHub Pages automatically (see `.github/workflows/deploy.yml`). It takes about a minute.

## Media scripts

- `npm run media` trims the raw videos in `assets/videos` into reels, the hero loop and the monsoon frames
- `npm run og` rebuilds the link preview image
