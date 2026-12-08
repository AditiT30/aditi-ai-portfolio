# Aditi Tiwari, AI Product Engineer: portfolio

A cinematic, scroll-driven 3D portfolio. The camera flies over procedurally generated terrain while each chapter tells one part of the story:

| Chapter | Scene | Interaction |
|---|---|---|
| Hero | Holographic drone | none |
| How I build | Drone breaks apart into the anatomy of a trusted AI product, with labels attached to each part | none |
| 01 AI copilot | Three proposed routes over terrain | Pick a route, approve it (Route B is blocked by a rule) |
| 02 C2 platform | 36-drone swarm with live mesh links and a scan ring | Jam the link and watch staged lost-link behaviour |
| 03 Simulation | 300 seeded Monte Carlo flights, failures in red | Run a new seeded batch |
| 04 Messaging | Message mesh with priority lanes | Flood with telemetry; control packets still land |
| Projects, Toolkit, Contact | Wide flyover, then back to base | none |

No 3D models, photos or videos: everything is generated in code.

## Stack

- **Three.js** (0.187) with custom GLSL shaders for terrain, hologram and trails
- **UnrealBloomPass** for glow
- **GSAP + ScrollTrigger** for text and panel reveals
- **Lenis** for smooth scrolling, driven from `gsap.ticker`
- **Vite** for dev server and build
- Fonts: Geist and Geist Mono (Google Fonts)

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # outputs to dist/
npm run preview  # serves dist/
```

## Deploy (free)

**Vercel:** push this folder to a GitHub repo, then on vercel.com choose Add New → Project → import the repo. It detects Vite automatically (build `npm run build`, output `dist`).

**Netlify or Cloudflare Pages:** same settings: build command `npm run build`, output directory `dist`.

Then add a custom domain (for example `aditi.dev`) in the host's dashboard.

## Where to edit

- **Words and links:** `index.html` (each chapter is a `<section class="ch">`)
- **Camera path per chapter:** the `K` object in `src/main.js` (`[cameraPosition], [lookAtTarget]`)
- **Colours and layout:** `src/style.css` (`--red`, `--ice`, `--bg`)
- **Terrain look:** `src/shaders.js` (`terrainVert` for shape, `terrainFrag` for contour lines)
- **Résumé:** replace `public/Aditi-Tiwari-Resume.pdf`

## Accessibility and performance

- Respects `prefers-reduced-motion` (no smooth scroll, no reveals, static scene)
- All content is real HTML text, readable by recruiters and search engines
- Lower resolution and fewer drones on phones
