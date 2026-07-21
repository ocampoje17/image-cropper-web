# Image Cropper Web

Client-side image editor: **crop** (with rotate, flip, aspect ratios, and pad beyond original bounds), **resize**, **compress**, **convert** (JPEG, PNG, WebP, AVIF, GIF, BMP, ICO), and **color LUT** grading (200+ procedural looks, Hald/.cube import, color match, film FX).

**Privacy:** images never leave your browser. No server upload.

- Live: [https://image-cropper.laychu.com](https://image-cropper.laychu.com)
- Repo: [ocampoje17/image-cropper-web](https://github.com/ocampoje17/image-cropper-web)

## Stack

- React + TypeScript + Vite
- Tailwind CSS + shadcn-style UI (Radix)
- Cropper.js (crop UX)
- Canvas 2D + `@jsquash/*` (WASM) for high-quality AVIF/WebP/JPEG when needed
- **WebGPU-first** LUT grading with WebGL2 + CPU fallback; film FX (grain / halation / bloom)
- i18n: Vietnamese / English

## Features

| Tool | Notes |
|------|--------|
| **Crop** | Aspect presets + custom, rotate/flip/zoom, crop **larger than original** with transparent or solid fill |
| **Resize** | Lock aspect, %, presets (HD, Full HD, …) |
| **Compress** | Quality slider, optional target KB |
| **Convert** | JPEG, PNG, WebP, AVIF, GIF (static), BMP, ICO |
| **LUT** | 200+ procedural looks by category; strength slider; non-stacking preset switch; advanced multi-layer; Hald CLUT + `.cube` import; color-match from reference image; export merged `.cube`; recent/favorites (localStorage + IndexedDB for custom); grain/halation/bloom |

## Develop

```bash
npm install
npm run dev
```

```bash
npm run build
npm run preview
```

## Deploy (GitHub Pages)

1. Repo **Settings → Pages → Source: GitHub Actions**
2. Push to `main` — workflow `.github/workflows/deploy.yml` builds and deploys
3. Custom domain: `public/CNAME` is set to `image-cropper.laychu.com` (Cloudflare DNS → GitHub Pages)

Vite `base` defaults to `/` (correct for a custom domain at site root). For project URL without custom domain:

```bash
GITHUB_PAGES_BASE=/image-cropper-web/ npm run build
```

## Browser support

Modern Chromium, Firefox, Safari. AVIF encode uses WASM and may be slower on first use (lazy-loaded).

## License

MIT
