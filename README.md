# shan's portfolio!

A game-library style portfolio: a sunny title screen, then your projects shown as "games" you browse.

## Run it

```bash
npm install
npm run dev        # → http://localhost:4321
```

## Controls

| Input | Title screen | Library |
|---|---|---|
| Scroll / swipe | start | next / previous project |
| ← → | – | browse |
| Enter / Space | start | open project |
| Esc / Backspace | – | back to title |
| Controller | A / Start | D-pad or stick to browse, A open, B back |

## Where things live

```
src/
  content/projects/*.md   ← one file per project (the "games")
  content.config.ts       ← the fields each project has
  components/Portfolio.tsx← title screen + library (React + Motion)
  components/Scene.astro  ← the sky/field background (pure CSS)
  pages/index.astro       ← home
  pages/projects/[slug].astro ← project detail page
  pages/about.astro
  styles/global.css       ← all styling
public/covers/            ← box art (placeholders right now)
```

## Add a project

Copy any file in `src/content/projects/`, change the fields, drop a cover in `public/covers/`. `order` controls its position in the row.

## Deploy

Push to GitHub → import the repo on Vercel / Netlify / Cloudflare Pages → done (build: `npm run build`, output: `dist`).
