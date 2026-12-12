# VibeWithSreeja

A motion-heavy personal site for Sreeja, a singer sharing reels and YouTube Shorts.
Two complete themes (Dream and Neon), a WebGL silk ribbon, a scroll-played monsoon scene, liquid photos and more.

## Run it

```
npm install
npm run dev
```

## Edit content

- Email and phone: `index.html`, search for `EDIT`
- Reel titles and gallery captions: top of `src/main.js`
- Link preview address: set `VITE_SITE_URL` in `.env` to the live site address, then `npm run build`

## Media scripts

- `npm run media` trims the raw videos in `assets/videos` (not committed) into reels, the hero loop and the monsoon frames
- `npm run og` rebuilds the link preview image
