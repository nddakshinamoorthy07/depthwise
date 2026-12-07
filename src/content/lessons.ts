import { DEFAULT_SETUP, productSharp, type Optics, type Setup } from "../engine/optics";
import { selectCamera, selectPhone } from "../engine/gear";
import type { ControlKey } from "../components/Controls";
import type { Level } from "../state/app";

export type Block = { kind: "p" | "tip" | "formula"; text: string };
export type Lesson = {
  id: string;
  level: Level;
  title: string;
  summary: string;
  minutes: number;
  body: Block[];
  setup: Setup;
  controls: ControlKey[];
  task: { prompt: string; hint: string; check: (o: Optics, s: Setup) => boolean };
  takeaway: string;
  /** why this lesson shows the 3D scene even when the user picked "My photo" */
  scene?: string;
};

export const FRAMING = "it's about framing, and your photo's framing can't change";
export const LIGHTS = "it uses the string lights behind the subject";

const S = (p: Partial<Setup>): Setup => ({ ...DEFAULT_SETUP, ...p });

export const LESSONS: Lesson[] = [
  // ── Beginner ───────────────────────────────────────────────────────────
  {
    id: "what-is-dof",
    level: "beginner",
    title: "What “depth of field” means",
    summary: "The sharp slice of your photo, and why it matters.",
    minutes: 3,
    body: [
      { kind: "p", text: "A camera can only focus at one distance. Things a little in front of or behind that distance still look sharp, but further away they turn blurry. That sharp slice is the depth of field." },
      { kind: "p", text: "In the 3D set, the green sheet is where the camera is focused and the orange box is the sharp zone. Anything inside the box looks sharp in the photo; anything outside it melts into blur." },
      { kind: "tip", text: "Portraits usually want a thin slice so the person pops. Landscapes want a deep slice so everything is sharp." },
    ],
    setup: S({ focal: 50, N: 1.8, distance: 2, bgDistance: 4 }),
    controls: ["aperture"],
    task: { prompt: "Move the aperture slider to f/8 or higher and watch the orange box stretch.", hint: "Slide it to the right.", check: (_o, s) => s.N >= 8 },
    takeaway: "Depth of field = the zone that looks sharp. You control how deep it is.",
  },
  {
    id: "aperture-blur",
    level: "beginner",
    title: "Aperture: your blur dial",
    summary: "Small f-numbers give big blur.",
    minutes: 4,
    body: [
      { kind: "p", text: "The aperture is a hole inside the lens that can open wide or close down. Its size is written as an f-number: f/1.8, f/4, f/8 and so on." },
      { kind: "p", text: "It feels backwards at first: a small number (f/1.8) is a wide-open hole, which gives a blurry background. A big number (f/11) is a tiny hole, which keeps more in focus." },
      { kind: "tip", text: "Look at small lights behind the subject (the string lights in the 3D scene, or any bright spots in your own photo). As you open the aperture they grow into soft balls of light. That's bokeh." },
    ],
    setup: S({ focal: 85, N: 8, distance: 2.5, bgDistance: 4 }),
    controls: ["aperture"],
    task: { prompt: "Make the background blur “Creamy” or better using only the aperture.", hint: "Try f/4 or lower.", check: (o) => o.bgLevel.tone >= 3 },
    takeaway: "Smaller f-number → blurrier background (and more light).",
  },
  {
    id: "get-closer",
    level: "beginner",
    title: "Get closer for more blur",
    summary: "Distance is the free blur control every camera has.",
    minutes: 3,
    body: [
      { kind: "p", text: "The closer you are to your subject, the thinner the sharp zone gets, and the blurrier the background looks." },
      { kind: "p", text: "Depth of field grows roughly with the square of distance. Halve the distance and you get about a quarter of the depth." },
      { kind: "tip", text: "Can't change the aperture? Take a step forward. It works on every camera and phone." },
    ],
    setup: S({ focal: 35, N: 2.8, distance: 4, bgDistance: 3 }),
    controls: ["distance"],
    task: { prompt: "Reach a “Creamy” background by changing only how close you stand.", hint: "Get within about a metre.", check: (o) => o.bgLevel.tone >= 3 },
    takeaway: "Closer subject = thinner sharp zone = more background blur.",
  },
  {
    id: "zoom",
    level: "beginner",
    title: "Zoom in, step back",
    summary: "Why portrait photographers love longer lenses.",
    minutes: 5,
    body: [
      { kind: "p", text: "Zooming in (a longer focal length) shows a smaller part of the scene. To keep the same framing you have to step back, and that changes how the background looks." },
      { kind: "p", text: "With a wide lens up close, the background is small and busy. With a long lens from further away, the background looks bigger, closer and much blurrier. That's called compression." },
      { kind: "tip", text: "Watch the trees in the photo grow as you zoom in and step back. Then check the 3D set: the camera has moved, not the trees." },
    ],
    setup: S({ focal: 24, N: 4, distance: 0.8, bgDistance: 4 }),
    controls: ["focal", "distance"],
    task: {
      prompt: "Frame a head-and-shoulders shot (subject fills more than 2× the frame height) with a “Creamy” background, at f/4.",
      hint: "Zoom to 100 mm or more, then step back until the face fills the frame.",
      check: (o) => o.subjectFrameFill > 2 && o.bgLevel.tone >= 3,
    },
    takeaway: "Same framing, longer lens → bigger, blurrier background.",
    scene: FRAMING,
  },
  {
    id: "background",
    level: "beginner",
    title: "Move the background away",
    summary: "Separation beats expensive lenses.",
    minutes: 3,
    body: [
      { kind: "p", text: "Standing your subject right against a wall makes the wall nearly as sharp as them. Pull them away from it, or find a background that's far behind, and it melts into blur." },
      { kind: "tip", text: "The quickest fix for a busy background: ask your subject to take five steps away from it." },
    ],
    setup: S({ focal: 50, N: 2.8, distance: 2, bgDistance: 0.8 }),
    controls: ["bgDistance"],
    task: { prompt: "Make the background “Creamy” by only moving it further away.", hint: "It needs to be more than ~6 m behind the subject.", check: (o) => o.bgLevel.tone >= 3 },
    takeaway: "More space behind your subject = more blur, for free.",
  },
  {
    id: "phones",
    level: "beginner",
    title: "Phones and Portrait mode",
    summary: "Why phones fake the blur.",
    minutes: 4,
    body: [
      { kind: "p", text: "Phone sensors are tiny, about 1/10 the area of a full-frame sensor, and their lenses are only a few millimetres long. Optically, almost everything ends up in focus." },
      { kind: "p", text: "Portrait mode measures depth and then blurs the background in software, imitating a big camera. It's the same idea this app uses to draw its photos." },
      { kind: "tip", text: "The phone's telephoto lens gives some real blur. Try it too!" },
    ],
    setup: selectPhone(S({ distance: 2, bgDistance: 4 }), "iphone-16-pro"),
    controls: ["gear", "portrait"],
    task: { prompt: "Turn on Portrait mode and get at least a “Soft” background.", hint: "Flip the Portrait mode switch, then pick a low f-number.", check: (o, s) => s.portraitMode && o.bgLevel.tone >= 2 },
    takeaway: "Small sensor = deep focus. Portrait mode simulates a big-camera look.",
  },

  // ── Intermediate ───────────────────────────────────────────────────────
  {
    id: "people-vs-objects",
    level: "beginner",
    title: "People vs objects",
    summary: "Why a product needs f/11 when a portrait needs f/1.8.",
    minutes: 4,
    body: [
      { kind: "p", text: "A person is big, so you stand a couple of metres away. A vase, a watch or a plate of food is small, so you stand much closer to fill the frame, and closer means a much thinner sharp zone." },
      { kind: "p", text: "Here a 30 cm vase is 60 cm from a 50 mm lens at f/1.8. Only about a centimetre is sharp: the front of the vase is fine, its sides and the plant already go soft. A portrait at the same f/1.8 from 2 m has over 10 cm of depth." },
      { kind: "tip", text: "That's why product and food photographers work at f/8–f/16 with a tripod, while portrait photographers open up. Same physics, different subject size." },
    ],
    setup: S({ subject: "object", cameraHeight: 1.05, focal: 50, N: 1.8, distance: 0.6, bgDistance: 1.5 }),
    controls: ["aperture", "distance"],
    task: { prompt: "Make the whole vase sharp, from its front back to its sides (4 cm).", hint: "Stop down a lot (f/11 or more), or step back a little.", check: productSharp },
    takeaway: "Smaller subject → you stand closer → thinner depth of field. Objects need smaller apertures than people.",
  },
  {
    id: "light-cost",
    level: "beginner",
    title: "More depth costs light",
    summary: "Why f/16 indoors gives you blurry, shaky photos.",
    minutes: 4,
    body: [
      { kind: "p", text: "A smaller hole lets in less light. Every step from f/5.6 to f/8 to f/11 halves it, so the camera has to keep the shutter open longer or brighten the picture with a higher ISO." },
      { kind: "p", text: "Indoors under lamps that adds up fast. At f/16 there isn't enough light to hand-hold a sharp shot even at ISO 12800: you'd get shake or a grainy, noisy picture. Watch the Exposure line in the Result panel." },
      { kind: "tip", text: "Use the widest aperture that still keeps the whole product sharp, or add light: a window, a lamp, a tripod with a longer shutter." },
    ],
    setup: S({ subject: "object", cameraHeight: 1.05, focal: 50, N: 16, distance: 0.8, bgDistance: 1.2, light: "indoor" }),
    controls: ["aperture", "light"],
    task: {
      prompt: "Keep the whole vase sharp (front to sides), with a shutter fast enough to hand-hold and no heavy noise.",
      hint: "Open up until the Exposure warning goes away, but stop while the product is still sharp (around f/8). Or move to window light.",
      check: (o, s) => productSharp(o, s) && !o.exposure.tooDark && !o.exposure.noisy,
    },
    takeaway: "Depth of field and light trade off: stop down only as far as the subject needs, then add light.",
  },
  {
    id: "stops",
    level: "intermediate",
    title: "Reading f-stops",
    summary: "The aperture scale, light and blur.",
    minutes: 4,
    body: [
      { kind: "p", text: "Full stops go f/1.4, 2, 2.8, 4, 5.6, 8, 11, 16. Each step multiplies the number by √2 and halves the light reaching the sensor. Cameras also offer thirds in between (f/3.2, f/3.5…)." },
      { kind: "p", text: "The blur disc scales with 1/N, so two stops (f/2.8 → f/5.6) halves the background blur and roughly doubles the depth of field." },
    ],
    setup: S({ focal: 50, N: 2.8, distance: 2.5, bgDistance: 4 }),
    controls: ["aperture"],
    task: { prompt: "Go exactly two stops down from f/2.8. Watch the blur disc halve in the readout.", hint: "f/2.8 → f/4 → f/5.6.", check: (_o, s) => Math.abs(s.N - 5.6) < 0.01 },
    takeaway: "One stop = ×√2 on the f-number = half the light.",
  },
  {
    id: "hyperfocal",
    level: "intermediate",
    title: "Hyperfocal focusing",
    summary: "Sharp from near to the horizon.",
    minutes: 5,
    body: [
      { kind: "p", text: "For landscapes you want the foreground and the mountains both sharp. Focus at the hyperfocal distance H and everything from H/2 to infinity is acceptably sharp." },
      { kind: "formula", text: "H = f + f² / (N · c)" },
      { kind: "p", text: "Focus at infinity and you waste all the depth in front of it. Focus too close and the horizon goes soft." },
    ],
    setup: S({ focal: 24, N: 8, distance: 12, bgDistance: 10 }),
    controls: ["aperture", "distance"],
    task: { prompt: "Set the focus distance so the far limit reaches ∞ and the near limit is within 2 m.", hint: "Focus a little past the hyperfocal number in the Result panel.", check: (o) => !isFinite(o.far) && o.near <= 2 },
    takeaway: "Focus at H: sharp from H/2 to infinity.",
  },
  {
    id: "equivalence",
    level: "intermediate",
    title: "Sensor size and equivalence",
    summary: "Translate any camera into full-frame terms.",
    minutes: 5,
    body: [
      { kind: "p", text: "Smaller sensors crop the image, so they need a shorter lens for the same framing. At the same f-number that also means more depth of field." },
      { kind: "formula", text: "Equivalent look = (focal × crop, f-number × crop)" },
      { kind: "p", text: "Micro Four Thirds has a crop of 2, so 25 mm f/1.4 there behaves like 50 mm f/2.8 on full frame: same framing, same depth of field." },
    ],
    setup: S({ sensorId: "mft", focal: 25, N: 4, distance: 2.5, bgDistance: 4 }),
    controls: ["sensor", "focal", "aperture"],
    task: {
      prompt: "On Micro Four Thirds, match the look of a full-frame 50 mm f/2.8.",
      hint: "Check the “Full-frame look” line in the Result panel.",
      check: (o) => o.eqFocal > 47 && o.eqFocal < 53 && o.eqN > 2.4 && o.eqN < 3.3 && o.sensor.id === "mft",
    },
    takeaway: "Multiply focal length and f-number by the crop factor to compare cameras.",
  },
  {
    id: "groups",
    level: "intermediate",
    title: "Enough depth for a group",
    summary: "Stop down just enough, no more.",
    minutes: 4,
    body: [
      { kind: "p", text: "Groups stand in rows. The front row and the back row both need to be inside the sharp zone, and remember about 1/3 of the zone is in front of the focus point and 2/3 behind it." },
      { kind: "tip", text: "Focus on the front row (or a third of the way in) and stop down until the back row is inside the zone." },
    ],
    setup: S({ focal: 35, N: 1.8, distance: 3, bgDistance: 5 }),
    controls: ["aperture"],
    task: { prompt: "Make both the front row (the subject) and a back row 1.2 m further away sharp.", hint: "Around f/4–f/5.6 at this distance.", check: (o, s) => o.inFocus(s.distance) && o.inFocus(s.distance + 1.2) },
    takeaway: "Stop down until the furthest row is inside the far limit.",
  },
  {
    id: "compression",
    level: "intermediate",
    title: "Compression is about position",
    summary: "What the lens does vs. where you stand.",
    minutes: 5,
    body: [
      { kind: "p", text: "A telephoto doesn't really squash space. It's the further-back camera position that changes the size ratio between subject and background; the long lens just crops to it." },
      { kind: "p", text: "Use the 3D set's Side view while you change lenses: keep the person the same size in the photo and watch where the camera has to stand." },
    ],
    setup: S({ focal: 24, N: 2.8, distance: 1.4, bgDistance: 6 }),
    controls: ["focal", "distance"],
    task: { prompt: "Use 85 mm or longer and keep the subject filling 60–75% of the frame height.", hint: "Zoom, then step back until the person fits again.", check: (o, s) => s.focal >= 85 && o.subjectFrameFill >= 0.6 && o.subjectFrameFill <= 0.75 },
    takeaway: "Perspective comes from camera position; focal length decides the crop.",
    scene: FRAMING,
  },

  // ── Advanced ───────────────────────────────────────────────────────────
  {
    id: "focus-on-eyes",
    level: "intermediate",
    title: "Faces have depth too",
    summary: "Eyes, nose and ears at f/1.4.",
    minutes: 4,
    body: [
      { kind: "p", text: "A face isn't flat. The tip of the nose sits about 3 cm in front of the eyes and the ears about 10 cm behind. With an 85 mm lens at f/1.4 from 1.2 m, the sharp zone is under 2 cm deep, so you can have sharp eyes or a sharp nose, not both." },
      { kind: "p", text: "Portrait photographers handle this three ways: focus exactly on the nearest eye (eye AF), stop down to f/2.8–f/5.6 for faces turned at an angle, or step back a little." },
      { kind: "tip", text: "Pets have it worse: a dog's nose can be 15 cm in front of its eyes." },
    ],
    setup: S({ focal: 85, N: 1.4, distance: 1.2, bgDistance: 4 }),
    controls: ["aperture", "distance"],
    task: { prompt: "Get both the eyes and the nose tip (3 cm closer) sharp, while the background stays Creamy.", hint: "Try around f/8 at this distance; check the background meter.", check: (o, s) => o.inFocus(s.distance) && o.inFocus(s.distance - 0.03) && o.bgLevel.tone >= 3 },
    takeaway: "Wide open and close, the sharp zone is thinner than a face. Choose the eye, or stop down.",
  },
  {
    id: "low-light",
    level: "intermediate",
    title: "Low light: what fast lenses are for",
    summary: "Freezing people at night without drowning in noise.",
    minutes: 4,
    body: [
      { kind: "p", text: "People move, so you need about 1/250 s to keep them sharp. On a street at night that is very little light. A kit zoom at f/4–f/5.6 can't get there: the camera runs out of ISO and the shot is either blurred or full of noise." },
      { kind: "p", text: "A fast prime at f/1.4–f/2 lets in 4–8 times more light than f/4. That is the real reason those lenses exist; the creamy background is a bonus." },
      { kind: "formula", text: "Each stop wider = half the ISO, or double the shutter speed" },
    ],
    setup: S({ focal: 50, N: 4, distance: 2, bgDistance: 6, light: "night" }),
    controls: ["aperture"],
    task: {
      prompt: "Get a clean, sharp night portrait: 1/250 s or faster without heavy noise.",
      hint: "Open up to f/2 or wider and watch the ISO drop.",
      check: (o) => !o.exposure.tooDark && !o.exposure.noisy,
    },
    takeaway: "Wide apertures buy light first and blur second. In low light that light is what saves the shot.",
  },
  {
    id: "formulas",
    level: "advanced",
    title: "The formulas, live",
    summary: "Thin-lens depth of field, end to end.",
    minutes: 6,
    body: [
      { kind: "formula", text: "H = f + f²/(N·c)    near = H·s/(H + (s − f))    far = H·s/(H − (s − f))" },
      { kind: "formula", text: "Blur disc  b(x) = f²·|x − s| / (N·x·(s − f))" },
      { kind: "p", text: "Every number in the Result panel comes from these equations. The photo uses b(x) for each pixel: its depth x gives a blur-disc size in millimetres, and dividing by the sensor height converts it into pixels." },
      { kind: "p", text: "For s ≪ H, total DoF ≈ 2·N·c·s²/f². It goes linearly with N and c, with the square of distance, and inversely with the square of focal length." },
    ],
    setup: S({ focal: 50, N: 2.8, distance: 1.5, bgDistance: 3 }),
    controls: ["focal", "aperture"],
    task: { prompt: "At 1.5 m, dial in a total depth of field between 9 and 11 cm.", hint: "Use 2·N·c·s²/f² to estimate first.", check: (o) => o.total >= 0.09 && o.total <= 0.11 },
    takeaway: "DoF ≈ 2Ncs²/f² until you approach the hyperfocal distance.",
  },
  {
    id: "coc",
    level: "advanced",
    title: "Choosing a circle of confusion",
    summary: "“Acceptably sharp” is a viewing decision.",
    minutes: 4,
    body: [
      { kind: "p", text: "The CoC encodes how closely the image will be inspected. The d/1500 convention (≈0.029 mm on full frame) assumes a modest print at reading distance." },
      { kind: "p", text: "Viewing at 100% on a 45 MP sensor shows blur far smaller than that. Switch to the strict standard and watch the published depth-of-field numbers shrink." },
    ],
    setup: S({ focal: 35, N: 8, distance: 4, bgDistance: 8 }),
    controls: ["coc", "aperture"],
    task: { prompt: "Switch to the strict standard (d/3000) and note how much the far limit moves.", hint: "It's in the Sharpness standard menu.", check: (_o, s) => s.coc === "strict" },
    takeaway: "DoF tables are only as good as their CoC assumption.",
  },
  {
    id: "diffraction",
    level: "advanced",
    title: "The diffraction trap",
    summary: "When stopping down stops helping.",
    minutes: 4,
    body: [
      { kind: "p", text: "Light passing a small opening spreads into an Airy pattern. Its core (≈1.342·N µm) grows with the f-number. Once it's bigger than the CoC, nothing is critically sharp any more." },
      { kind: "p", text: "Small sensors have small CoCs, so they hit it early. The whole image goes soft past about f/22 on full frame, f/14 on APS-C and f/8 on a 1-inch sensor; fine detail starts softening at about half those f-numbers (f/11, f/7, f/4), which shows at 100% on high-resolution cameras." },
    ],
    setup: S({ sensorId: "1in", focal: 9, N: 2.8, distance: 3, bgDistance: 10 }),
    controls: ["aperture"],
    task: { prompt: "On this 1-inch sensor, choose the smallest aperture (largest f-number) that's still below the diffraction limit.", hint: "The limit is shown in the Result panel.", check: (o, s) => !o.diffractionRisk && s.N >= o.diffraction / 1.15 },
    takeaway: "Stop down only to the diffraction limit; beyond it you trade sharpness for depth.",
  },
  {
    id: "bokeh-shape",
    level: "advanced",
    title: "Bokeh shape and aperture blades",
    summary: "Why some lenses draw polygons.",
    minutes: 3,
    body: [
      { kind: "p", text: "Every out-of-focus point of light becomes an image of the aperture. Rounded blades keep it circular; straight blades show their polygon, especially stopped down." },
      { kind: "tip", text: "Move the background lights closer or further to see the discs grow and shrink." },
    ],
    setup: S({ focal: 85, N: 2, distance: 2, bgDistance: 5 }),
    controls: ["blades", "aperture", "bgDistance"],
    task: { prompt: "Pick a 6-blade aperture and make the bokeh discs clearly visible (Creamy or better).", hint: "Wide aperture, distant background.", check: (o, s) => s.blades === 6 && o.bgLevel.tone >= 3 },
    takeaway: "Bokeh is the aperture's shadow, projected by every highlight.",
    scene: LIGHTS,
  },
  {
    id: "focus-pull",
    level: "advanced",
    title: "Front focus, back focus and rack focus",
    summary: "Moving the focus plane on purpose (or not).",
    minutes: 4,
    body: [
      { kind: "p", text: "Autofocus sometimes lands behind the eyes (back focus). Filmmakers move focus deliberately from one subject to another (a rack focus or focus pull)." },
      { kind: "tip", text: "In the full Lab, try Animate → Focus pull to watch it play out." },
    ],
    setup: S({ focal: 85, N: 1.8, distance: 2.5, bgDistance: 4 }),
    controls: ["focusOffset", "aperture"],
    task: { prompt: "Pull focus to the string lights so they're sharp and the person is blurred.", hint: "Push the focus error to about the background distance.", check: (o, s) => o.inFocus(s.distance + s.bgDistance) && !o.inFocus(s.distance) },
    takeaway: "The focus plane, not the subject, decides what's sharp.",
    scene: LIGHTS,
  },
  {
    id: "close-up",
    level: "advanced",
    title: "Close-up and macro",
    summary: "Millimetres of focus, diffraction, and focus stacking.",
    minutes: 5,
    body: [
      { kind: "p", text: "Close up, depth of field depends on magnification m, how big the subject is on the sensor. Here a 90 mm macro lens is focused 30 cm from the sensor, about 1:1.4. (Macro lenses reach life size by shortening their focal length as they focus; the simulator models that.) At f/2.8 about half a millimetre is sharp." },
      { kind: "formula", text: "DoF ≈ 2·N·c·(1 + m) / m²     effective aperture = N·(1 + m)" },
      { kind: "p", text: "Stopping down helps, but close up the lens behaves like a smaller aperture than the one you set. At this magnification f/11 acts like about f/19 for diffraction and exposure, close to the full-frame limit of about f/22. For more depth, macro photographers shoot a focus stack: many frames with focus stepped a little each time, merged in software." },
    ],
    setup: selectCamera(S({ subject: "object", cameraHeight: 1.05, focal: 90, N: 2.8, distance: 0.3, bgDistance: 1 }), "sony-a7iv", "fe:FE 90mm F2.8 Macro G"),
    controls: ["aperture"],
    task: { prompt: "Get at least 2 mm of sharp depth without the effective aperture crossing the diffraction limit.", hint: "Watch the effective aperture in the Result panel: around f/10–f/11.", check: (o) => o.total >= 0.002 && !o.diffractionRisk },
    takeaway: "Macro depth is millimetres. Stop down to just under the diffraction limit, then focus-stack for more.",
  },
  {
    id: "focus-stack",
    level: "advanced",
    title: "Planning a focus stack",
    summary: "How many frames a sharp close-up really needs.",
    minutes: 5,
    body: [
      { kind: "p", text: "When the subject is deeper than the sharp zone, macro and product photographers take several frames, moving focus a little each time, and merge them in software. Each frame should overlap the next by about 20%." },
      { kind: "formula", text: "frames ≈ subject depth ÷ (0.8 × DoF per frame)" },
      { kind: "p", text: "Stopping down means fewer frames, but past the diffraction limit every frame is soft, and close up the effective aperture N·(1 + m) gets there sooner. The sweet spot is just below the limit. Stepping back (less magnification) cuts the count much more than the aperture does." },
    ],
    setup: selectCamera(S({ subject: "object", cameraHeight: 1.05, focal: 90, N: 5.6, distance: 0.4, bgDistance: 1 }), "sony-a7iv", "fe:FE 90mm F2.8 Macro G"),
    controls: ["aperture"],
    task: {
      prompt: "Plan a stack of 8 frames or fewer for the vase (4 cm from its front to its sides) without crossing the diffraction limit.",
      hint: "Watch \"Frames to stack\" and the effective aperture: f/13–f/14 here.",
      check: (o) => o.stackFrames <= 8 && !o.diffractionRisk,
    },
    takeaway: "Stack just under the diffraction limit, and remember that a step back saves more frames than a stop down.",
  },
];

export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);
