# Noxline

**Noxline** is an arcade motorcycle street racer from **Ikshana Solutions**. Race a neon-lit city at dusk, tune your bike in the garage, and spend credits on body kits, paint, and underglow.

The project is a static client-side web game (Vite + Three.js). It is built to deploy on Vercel from this repository and to wrap later with Capacitor for iOS and Android.

## Play

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

### Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Throttle | `W` / `↑` | **GAS** |
| Brake | `S` / `↓` | **BRK** |
| Steer | `A` `D` / `←` `→` | Left / right pads |
| Nitro | `Shift` / `Space` | **NOS** |
| Pause | `P` / `Esc` | **II** |
| Mute | `M` | Speaker button |
| Rain | Menu / HUD **Rain** | Menu / HUD **Rain** |

The game pauses when the tab or app is backgrounded.

## Vercel

This repo is meant to deploy with Vercel’s Git integration and default Vite settings:

- **Framework preset:** Vite
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Install command:** `npm install`
- **Root directory:** repository root

`vercel.json` records those settings. No environment variables or secrets are required. All models, HDRIs, textures, and decoder files ship with the build.

## Capacitor (iOS and Android)

The web build uses relative asset paths (`base: './'`), bundles every runtime file locally, and does not call a CDN. Progress is stored in `localStorage`. Safe-area insets pad the HUD and menus.

1. Build the web app: `npm run build`
2. Install Capacitor in this project (once):

```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npx cap add ios
npx cap add android
```

3. `capacitor.config.json` already sets `appId` (`com.ikshanasolutions.noxline`), `appName` (`Noxline`), and `webDir` (`dist`).
4. After each web change:

```bash
npm run build
npx cap sync
npx cap open ios
npx cap open android
```

5. In Xcode / Android Studio, set landscape orientation if you want a locked racer layout, and enable the usual store icons and splash screens.

Suggested native notes:

- Keep the WebView fullscreen; the game already reads `safe-area-inset-*`.
- Pause-on-background uses the Page Visibility API, which Capacitor WebViews fire when the app is backgrounded.
- No extra native audio plugin is required; engine and effects use the Web Audio API after the first tap.

Store submission is out of scope for this repository snapshot.

## Graphics quality

Quality defaults automatically (`auto`) from device memory, CPU cores, and whether the device is touch-first. The menu can cycle **auto / low / medium / high**.

- **Low:** no bloom or motion blur, fewer city props
- **Medium:** bloom, motion blur, contact shadows (typical phone default)
- **High:** higher pixel ratio and denser lighting

## Credits and licenses

Third-party assets and their licenses are listed in [CREDITS.md](./CREDITS.md). Game code is original work for Ikshana Solutions.
