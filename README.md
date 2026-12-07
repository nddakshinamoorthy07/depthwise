# Depthwise

Learn depth of field by doing. You change real camera settings and watch two views update together: a rendered photo with physically based blur, and a 3D "director" view showing where the camera is and where the sharp zone falls.

**Live app:** https://depthwise-nine.vercel.app

## Run it

```
git clone https://github.com/nddakshinamoorthy07/depthwise.git
cd depthwise
npm install
npm run dev      # http://127.0.0.1:5173
npm test         # optics + content solvability tests
npm run build    # static site in dist/ (works from any sub-path, e.g. GitHub Pages)
```

Deployed on Vercel (`vercel.json`): `npx vercel --prod` builds and publishes `dist/`.

## What's inside

| Area | What it does |
|---|---|
| **My plan** | Four questions (level, what you shoot, your gear, time per week) give you an ordered plan from basics to advanced: lessons, guides, practice and lens drills, scheduled week by week with progress. |
| **Your photo** | Upload any photo (or use the sample). Mark the subject and foreground with a brush, or use **Auto depth (AI)**. Then change settings and watch the blur change live. Views: before/after slider, side by side, focus map, and A-vs-B gear on the same photo. Tap to focus. The 3D set and the rendered sample update alongside. If you don't mark anything, the app guesses a subject in the middle (and runs AI depth automatically when the model is already downloaded), and it warns when your photo's background is already blurred. Switch on **Use this photo everywhere** and the Lab, every lesson, practice brief, lens drill, technique guide and Compare show live blur on your photo (a "3D scene / My photo" switch sits on each). The photo, your painted masks and the AI depth are saved on this device (IndexedDB) and never uploaded. |
| **Techniques** | Camera fundamentals (exposure triangle, focus modes, focal lengths, subject size, composition, holding steady) and 12 subject guides (portraits, products, food, pets, groups, landscapes, street, sport, macro, night, video, phone). Each guide explains why that subject is different and gives starting settings, steps for your level, common mistakes and suitable lenses. |
| **Learn** | 22 short lessons in three levels (beginner, intermediate, advanced). Each one has a task you solve in the live simulator, including people vs objects, the light cost of stopping down, low light with fast lenses, faces having depth, macro and planning a focus stack. Lessons about framing or the string lights stay on the 3D scene even when your photo is selected. |
| **Practice** | 9 shooting briefs plus 9 lens drills, each locked to one real lens (kit zoom, 24-70, 35, 50, 85, 135, 16-35, 70-200, 90 macro). All have goals and ★★★ bonus goals. |
| **Lab** | A free sandbox with scenario presets, focus/aperture/walk animations and shareable links. |
| **Compare** | Two setups side by side, with "match framing" (phone vs full frame, 35 vs 85 mm, APS-C vs FF, kit zoom vs fast prime). |
| **Glossary** | 20 terms (including shutter, ISO, autofocus modes and magnification), each explained at all three levels. |
| **About** | What the project is, its goal, features, how the optics and rendering work, the tech stack, the project structure, a complete setup guide with troubleshooting, the roadmap and the creator's contact details. |
| **Feedback** | A form (topic, an aperture-style rating, message) that opens the visitor's email app with the message addressed to the creator. No server or tracking. A floating Feedback button and the footer link to it. |
| **Gear** | 20 camera bodies with their real lenses (closest focus, smallest aperture and third-stop aperture steps on zooms), 7 phones (2024–2025 flagships plus a typical mid-range phone) with their lenses and Portrait mode, plus every common sensor size. |

On phones the photo stays pinned at the top while you scroll to the sliders. Labels, hints and visible controls change with the level you pick. Progress, level, units (m/ft) and theme are saved in the browser.

## How it works

- `src/engine/optics.ts`: thin-lens depth of field (hyperfocal distance, near and far limits, blur disc, field of view, equivalence), plus:
  - **Close-up:** macro lenses shorten their focal length as they focus, so the 90 mm macro reaches 1:1 at 28 cm; distances are then measured from the sensor and the effective aperture N·(1 + m) is used for diffraction and exposure.
  - **Diffraction, one rule everywhere:** fine detail softens once the Airy disc passes half the circle of confusion (about f/11 on full frame) and everything is soft past the whole CoC (about f/22).
  - **Exposure:** shutter and ISO for the chosen light (sun to night street), keeping 1/250 s for people or the hand-held rule for still objects, with warnings for too dark, too bright and noisy.
- `src/engine/lenses.ts` + `src/engine/gear.ts`: lens data and limits (closest focus, smallest aperture, variable-aperture zooms).
- `src/render/dofPipeline.ts`: a multi-pass WebGL blur based on circle of confusion. It handles aperture-blade bokeh shapes and bokeh highlights from the string lights.
- `src/render/directorRenderer.ts`: an orbitable 3D view showing the camera, view frustum, focus plane and depth-of-field volume.
- `src/engine/photoDepth.ts` + `src/render/imageDof.ts`: blur on uploaded photos. Every pixel gets a distance from painted masks, a receding ground plane, or an AI depth map calibrated to your subject and background distances, then goes through the same blur pipeline as the 3D photo.
- `src/render/aiDepth.ts`: optional Depth Anything V2 (small) via transformers.js, lazy-loaded. The model (about 27 MB, or 50 MB on WebGPU) downloads from Hugging Face once and is cached by the browser; photos never leave the device. The build also ships the ~21 MB ONNX runtime `.wasm`, which is only fetched when someone clicks Auto depth.
- `src/content/`: lessons, challenges, lens drills, technique guides, the plan builder and the glossary. Tests check that every lesson and challenge starts unsolved and can be solved, that guides link to real content, and that every plan covers all lessons.

Gear specs are approximate published figures. Phone Portrait mode is simulated as an equivalent full-frame aperture.

## Interface

Glass panels with an orange-to-amber accent in light and dark themes, lens-barrel sliders (engraved marks, a green sharp-zone band on the distance ring), an aperture iris that closes as you stop down, a viewfinder overlay on the photo (AF point, shutter, ISO) and a custom cursor for mouse users: a lens ring that grows over buttons, becomes an AF bracket over the photo and 3D set and squeezes on click. Touch screens and text fields keep the normal cursor.

## Contact and feedback

Built by Dakshina Moorthy N D.

- Email: [nddakshinamoorthy07@gmail.com](mailto:nddakshinamoorthy07@gmail.com)
- LinkedIn: [dakshina-moorthy-n-d](https://www.linkedin.com/in/dakshina-moorthy-n-d-9a365b313)
- In the app: **About → Send feedback**, or the Feedback button in the corner.

## Who it's for and where it could go

- **Audiences:** new camera and phone owners, hobbyists moving off auto mode, product and food sellers shooting their own listings, video and film students learning focus pulls, and photography teachers who need a visual to project in class.
- **Possible business models:** free core app with paid advanced tracks or challenge packs; a classroom licence (teacher dashboard, assignments); affiliate links on gear pages ("see what this lens does before you buy"); an embeddable widget for camera shops and review sites.
- **Next features worth building:** a camera and lens database editor, streaks and certificates, live camera preview, and an offline PWA.
