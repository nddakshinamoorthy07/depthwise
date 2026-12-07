import { DEFAULT_SETUP, blurDisc, productSharp, type Optics, type Setup } from "../engine/optics";
import { selectCamera, selectPhone } from "../engine/gear";
import { FRAMING, LIGHTS } from "./lessons";
import type { ControlKey } from "../components/Controls";
import type { Level } from "../state/app";

export type Goal = { label: string; check: (o: Optics, s: Setup) => boolean };
export type Challenge = {
  id: string;
  level: Level;
  title: string;
  brief: string;
  setup: Setup;
  controls: ControlKey[];
  goals: Goal[]; // all required for ★
  bonus: [Goal, Goal]; // ★★ and ★★★
  hints: string[];
  /** "lens" drills lock you to one real lens */
  kind?: "brief" | "lens";
  lens?: string;
  /** why this brief shows the 3D scene even when the user picked "My photo" */
  scene?: string;
};

const S = (p: Partial<Setup>): Setup => ({ ...DEFAULT_SETUP, ...p });
const subjectSharp: Goal = { label: "Subject's face is sharp", check: (o, s) => o.inFocus(s.distance - 0.03) && o.inFocus(s.distance + 0.03) };

export const CHALLENGES: Challenge[] = [
  {
    id: "dreamy-portrait",
    level: "beginner",
    title: "Dreamy portrait",
    brief: "A client wants a soft, glowing background behind them. Make them pop.",
    setup: S({ focal: 50, N: 8, distance: 4, bgDistance: 2 }),
    controls: ["aperture", "distance", "bgDistance"],
    goals: [subjectSharp, { label: "Background is Creamy or better", check: (o) => o.bgLevel.tone >= 3 }],
    bonus: [
      { label: "Background is Very creamy", check: (o) => o.bgLevel.tone >= 4 },
      { label: "Subject fills at least half the frame height", check: (o) => o.subjectFrameFill >= 0.5 },
    ],
    hints: ["Open the aperture first.", "Step closer, then move the background further back."],
  },
  {
    id: "phone-real-blur",
    level: "beginner",
    title: "Real blur on a phone",
    brief: "No Portrait mode allowed. Get genuine optical blur from a phone.",
    setup: selectPhone(S({ distance: 2, bgDistance: 4 }), "iphone-16-pro"),
    controls: ["gear", "distance", "bgDistance"],
    goals: [{ label: "Background at least Soft, optically", check: (o, s) => !s.portraitMode && o.bgLevel.tone >= 2 }, subjectSharp],
    bonus: [
      { label: "Using the telephoto lens", check: (_o, s) => s.gear.kind === "phone" && s.gear.lensIndex === 2 },
      { label: "Creamy without Portrait mode", check: (o, s) => !s.portraitMode && o.bgLevel.tone >= 3 },
    ],
    hints: ["The 5× telephoto has a much longer real focal length.", "Get close and put lots of space behind the subject."],
  },
  {
    id: "all-sharp",
    level: "beginner",
    title: "Everything sharp",
    brief: "Travel shot: your friend at a viewpoint and the trees behind, all in focus.",
    setup: S({ focal: 35, N: 2, distance: 5, bgDistance: 6 }),
    controls: ["aperture", "distance"],
    goals: [
      { label: "Far limit reaches infinity", check: (o) => !isFinite(o.far) },
      { label: "Subject is sharp", check: (o, s) => o.inFocus(s.distance) },
    ],
    bonus: [
      { label: "Aperture no smaller than f/11", check: (_o, s) => s.N <= 11 },
      { label: "Sharp from 2.5 m or closer", check: (o) => o.near <= 2.5 },
    ],
    hints: ["Stop down to f/8–f/11.", "Focus around the hyperfocal distance."],
  },
  {
    id: "group-two-rows",
    level: "intermediate",
    title: "Two-row group",
    brief: "Five people in two rows, 0.8 m apart. Everyone sharp, background still soft.",
    setup: S({ focal: 35, N: 1.8, distance: 3, bgDistance: 10 }),
    controls: ["aperture", "distance", "focal"],
    goals: [
      { label: "Front row sharp", check: (o, s) => o.inFocus(s.distance) },
      { label: "Back row (0.8 m behind) sharp", check: (o, s) => o.inFocus(s.distance + 0.8) },
    ],
    bonus: [
      { label: "Aperture f/4 or wider", check: (_o, s) => s.N <= 4 },
      { label: "Background still Soft or better", check: (o) => o.bgLevel.tone >= 2 },
    ],
    hints: ["Stopping down is one way; stepping back is another.", "A wider lens from further back keeps the group in frame with more depth."],
  },
  {
    id: "match-look",
    level: "intermediate",
    title: "Match the full-frame look",
    brief: "Your client loves the 85 mm f/1.8 full-frame look. You own a Fujifilm X-T5.",
    setup: selectCamera(S({ distance: 3, bgDistance: 4 }), "fuji-xt5"),
    controls: ["gear", "focal", "aperture", "distance"],
    goals: [
      { label: "Framing equivalent to 78–92 mm", check: (o) => o.eqFocal >= 78 && o.eqFocal <= 92 },
      { label: "Depth like f/2.8 full frame or shallower", check: (o) => o.eqN <= 2.85 },
    ],
    bonus: [
      { label: "Depth like f/2 or shallower", check: (o) => o.eqN <= 2.05 },
      { label: "Subject sharp and background Very creamy", check: (o, s) => o.inFocus(s.distance) && o.bgLevel.tone >= 4 },
    ],
    hints: ["Crop factor is 1.5: 85 ÷ 1.5 ≈ 56 mm.", "Look through the lens list for a fast prime."],
  },
  {
    id: "hyperfocal-hike",
    level: "intermediate",
    title: "Hyperfocal hike",
    brief: "Wildflowers at your feet, mountains on the horizon, a 24 mm lens.",
    setup: S({ focal: 24, N: 4, distance: 20, bgDistance: 10 }),
    controls: ["aperture", "distance"],
    goals: [
      { label: "Far limit reaches infinity", check: (o) => !isFinite(o.far) },
      { label: "Near limit within 2 m", check: (o) => o.near <= 2 },
    ],
    bonus: [
      { label: "Done at f/8 or wider", check: (_o, s) => s.N <= 8 },
      { label: "Near limit within 1.5 m", check: (o) => o.near <= 1.5 },
    ],
    hints: ["Focus at the hyperfocal distance shown in the Result panel.", "At f/8, H is about 2.5 m."],
  },
  {
    id: "diffraction-trap",
    level: "advanced",
    title: "Diffraction trap",
    brief: "Compact camera, 1-inch sensor, landscape. Maximise depth without going soft.",
    setup: S({ sensorId: "1in", focal: 9, N: 2.8, distance: 1.5, bgDistance: 10 }),
    controls: ["aperture", "distance", "focal"],
    goals: [
      { label: "Below the diffraction limit", check: (o) => !o.diffractionRisk },
      { label: "Far limit reaches infinity", check: (o) => !isFinite(o.far) },
    ],
    bonus: [
      { label: "Within a third stop of the limit", check: (o, s) => s.N >= o.diffraction / 1.15 },
      { label: "Sharp from 1 m or closer", check: (o) => o.near <= 1 },
    ],
    hints: ["The diffraction limit is around f/8 on this sensor.", "A wider focal length helps more than stopping down."],
  },
  {
    id: "compression",
    level: "advanced",
    title: "Compression master",
    brief: "Make the trees loom large behind a full-length portrait.",
    setup: S({ focal: 35, N: 2.8, distance: 3, bgDistance: 6 }),
    controls: ["focal", "aperture", "distance", "bgDistance"],
    goals: [
      { label: "Full-length framing (55–80% of frame height)", check: (o) => o.subjectFrameFill >= 0.55 && o.subjectFrameFill <= 0.8 },
      { label: "135 mm-equivalent or longer", check: (o) => o.eqFocal >= 135 },
      { label: "Background Creamy or better", check: (o) => o.bgLevel.tone >= 3 },
    ],
    bonus: [
      { label: "200 mm-equivalent or longer", check: (o) => o.eqFocal >= 200 },
      { label: "Still Creamy at f/2.8 or slower (no exotic glass)", check: (o, s) => s.N >= 2.8 && o.bgLevel.tone >= 3 },
    ],
    hints: ["Long lens, step far back.", "Full-length framing means a big distance, so push the background as far back as it goes."],
    scene: FRAMING,
  },
  {
    id: "rack-focus",
    level: "advanced",
    title: "Rack focus",
    brief: "End the shot on the string lights: sharp lights, the actor melting away.",
    setup: S({ focal: 85, N: 2.8, distance: 2.5, bgDistance: 4 }),
    controls: ["focusOffset", "aperture"],
    goals: [
      { label: "String lights in focus", check: (o, s) => o.inFocus(s.distance + s.bgDistance) },
      { label: "Actor out of focus", check: (o, s) => !o.inFocus(s.distance) },
    ],
    bonus: [
      { label: "Actor blur at least 4× the CoC", check: (o, s) => blurDisc(o.eff.f, o.eff.N, o.focus * 1000, s.distance * 1000) >= 4 * o.coc },
      { label: "Kept at f/2.8 or wider", check: (_o, s) => s.N <= 2.8 },
    ],
    hints: ["Focus error moves the focus plane.", "Wide apertures make the actor blur more."],
    scene: LIGHTS,
  },
];

// ── Lens drills: one real lens each (Sony A7 IV body), so you learn what each lens type is for ──
const A7 = "sony-a7iv";
const drill = (lensName: string, p: Partial<Setup>) => selectCamera(S(p), A7, `fe:${lensName}`);
const sharp = (d: number, label = "Subject's face is sharp"): Goal => ({ label, check: (o, s) => o.inFocus(s.distance - d) && o.inFocus(s.distance + d) });

export const LENS_DRILLS: Challenge[] = [
  {
    id: "lens-kit-pro",
    kind: "lens",
    lens: "Kit zoom 28-70mm f/3.5-5.6",
    level: "beginner",
    title: "Kit zoom, pro look",
    brief: "The lens that came in the box. Get a properly blurred background anyway.",
    setup: drill("FE 28-70mm F3.5-5.6 (kit)", { focal: 28, N: 3.5, distance: 3, bgDistance: 3 }),
    controls: ["focal", "aperture", "distance", "bgDistance"],
    goals: [sharp(0.03), { label: "Background Creamy or better", check: (o) => o.bgLevel.tone >= 3 }],
    bonus: [
      { label: "Using the long end (65 mm or more)", check: (_o, s) => s.focal >= 65 },
      { label: "Background 10 m or more behind", check: (_o, s) => s.bgDistance >= 10 },
    ],
    hints: ["Zoom all the way in. The aperture gets smaller, but the longer focal length wins.", "Then get close and move the background away."],
  },
  {
    id: "lens-50-fulllength",
    kind: "lens",
    lens: "50mm f/1.8 prime",
    level: "beginner",
    title: "Nifty fifty, full length",
    brief: "Head-to-toe portrait with the cheapest fast lens there is.",
    setup: drill("FE 50mm F1.8", { focal: 50, N: 8, distance: 2, bgDistance: 4 }),
    controls: ["aperture", "distance", "bgDistance"],
    goals: [{ label: "Full-length framing (person fills 70–95% of the height)", check: (o) => o.subjectFrameFill >= 0.7 && o.subjectFrameFill <= 0.95 }, sharp(0.03)],
    bonus: [
      { label: "Background Soft or better", check: (o) => o.bgLevel.tone >= 2 },
      { label: "Shot at f/2 or wider", check: (_o, s) => s.N <= 2 },
    ],
    hints: ["Step back until the whole person fits.", "Full length needs distance, so open the aperture to keep the blur."],
    scene: FRAMING,
  },
  {
    id: "lens-2470-environmental",
    kind: "lens",
    lens: "Standard zoom 24-70mm f/2.8",
    level: "beginner",
    title: "Standard zoom, environmental portrait",
    brief: "Show the person and where they are: a café, a workshop, a park.",
    setup: drill("FE 24-70mm F2.8 GM II", { focal: 70, N: 8, distance: 5, bgDistance: 3 }),
    controls: ["focal", "aperture", "distance", "bgDistance"],
    goals: [
      { label: "Focal length 35–50 mm", check: (_o, s) => s.focal >= 35 && s.focal <= 50 },
      { label: "Person fills 50–80% of the height", check: (o) => o.subjectFrameFill >= 0.5 && o.subjectFrameFill <= 0.8 },
      sharp(0.03),
    ],
    bonus: [
      { label: "Background just soft, still readable", check: (o) => o.bgLevel.tone >= 1 && o.bgLevel.tone <= 2 },
      { label: "Shot at f/2.8", check: (_o, s) => s.N <= 2.8 },
    ],
    hints: ["Zoom out to 35 mm and step back until the person fills about two thirds of the frame.", "Environmental portraits keep the background recognisable on purpose."],
    scene: FRAMING,
  },
  {
    id: "lens-35-zone",
    kind: "lens",
    lens: "35mm f/1.8 prime",
    level: "intermediate",
    title: "35 mm zone focus",
    brief: "Street photography: pre-focus so anyone 2–6 m away is sharp without waiting for autofocus.",
    setup: drill("FE 35mm F1.8", { focal: 35, N: 1.8, distance: 3, bgDistance: 6 }),
    controls: ["aperture", "distance"],
    goals: [
      { label: "Sharp from 2 m or closer", check: (o) => o.near <= 2 },
      { label: "Sharp to 6 m or further", check: (o) => o.far >= 6 },
    ],
    bonus: [
      { label: "Zone covers 2–8 m", check: (o) => o.near <= 2 && o.far >= 8 },
      { label: "Done at f/11 or wider (faster shutter)", check: (_o, s) => s.N <= 11 },
    ],
    hints: ["Stop down to around f/8–f/9 and focus at about 3 m.", "Focusing a little further pushes both ends of the zone back."],
  },
  {
    id: "lens-85-headshot",
    kind: "lens",
    lens: "85mm f/1.4 portrait prime",
    level: "intermediate",
    title: "85 mm headshot",
    brief: "Tight headshot for a LinkedIn profile: sharp eyes, background gone.",
    setup: drill("FE 85mm F1.4 GM II", { focal: 85, N: 1.4, distance: 4, bgDistance: 4 }),
    controls: ["aperture", "distance", "bgDistance"],
    goals: [
      { label: "Head-and-shoulders framing (person fills 4× the height or more)", check: (o) => o.subjectFrameFill >= 4 },
      sharp(0.01, "Eyes are sharp"),
    ],
    bonus: [
      { label: "Whole face sharp (±3 cm)", check: (o, s) => o.inFocus(s.distance - 0.03) && o.inFocus(s.distance + 0.03) },
      { label: "Background Creamy or better", check: (o) => o.bgLevel.tone >= 3 },
    ],
    hints: ["Get within about 1.5 m.", "At this distance f/1.4 is too thin for a whole face; try f/4."],
    scene: FRAMING,
  },
  {
    id: "lens-135-compression",
    kind: "lens",
    lens: "135mm f/1.8 tele prime",
    level: "intermediate",
    title: "135 mm from across the room",
    brief: "Candid portrait from far enough away that they forget you're there.",
    setup: drill("FE 135mm F1.8 GM", { focal: 135, N: 8, distance: 3, bgDistance: 2 }),
    controls: ["aperture", "distance", "bgDistance"],
    goals: [{ label: "At least 5 m away", check: (_o, s) => s.distance >= 5 }, sharp(0.03), { label: "Background Creamy or better", check: (o) => o.bgLevel.tone >= 3 }],
    bonus: [
      { label: "Still Creamy at f/2.8 or slower", check: (o, s) => s.N >= 2.8 && o.bgLevel.tone >= 3 },
      { label: "Waist-up framing (fills 1–2× the height)", check: (o) => o.subjectFrameFill >= 1 && o.subjectFrameFill <= 2 },
    ],
    hints: ["A long lens blurs a lot even from far away.", "Push the background further back too."],
    scene: FRAMING,
  },
  {
    id: "lens-1635-landscape",
    kind: "lens",
    lens: "Ultra-wide zoom 16-35mm f/2.8",
    level: "intermediate",
    title: "Ultra-wide, everything sharp",
    brief: "Rocks a metre from the lens, mountains on the horizon, all sharp.",
    setup: drill("FE 16-35mm F2.8 GM II", { focal: 35, N: 2.8, distance: 5, bgDistance: 15 }),
    controls: ["focal", "aperture", "distance"],
    goals: [
      { label: "Focal length 20 mm or wider", check: (_o, s) => s.focal <= 20 },
      { label: "Far limit reaches infinity", check: (o) => !isFinite(o.far) },
      { label: "Sharp from 1 m or closer", check: (o) => o.near <= 1 },
    ],
    bonus: [
      { label: "f/11 or wider (no diffraction worries)", check: (_o, s) => s.N <= 11 },
      { label: "Sharp from 70 cm", check: (o) => o.near <= 0.7 },
    ],
    hints: ["Zoom out to 16 mm and use f/8.", "Focus at the hyperfocal distance in the Result panel."],
  },
  {
    id: "lens-70200-sports",
    kind: "lens",
    lens: "Tele zoom 70-200mm f/2.8",
    level: "advanced",
    title: "70-200 on the sideline",
    brief: "A footballer 15 m away running towards you. Keep them in the sharp zone.",
    setup: drill("FE 70-200mm F2.8 GM II", { focal: 70, N: 2.8, distance: 5, bgDistance: 10 }),
    controls: ["focal", "aperture", "distance"],
    goals: [
      { label: "Focal length 150 mm or more", check: (_o, s) => s.focal >= 150 },
      { label: "Player at least 15 m away", check: (_o, s) => s.distance >= 15 },
      { label: "At least 1 m of sharp depth", check: (o) => o.total >= 1 },
    ],
    bonus: [
      { label: "f/4 or wider (fast shutter)", check: (_o, s) => s.N <= 4 },
      { label: "Background Soft or better", check: (o) => o.bgLevel.tone >= 2 },
    ],
    hints: ["Zoom to 200 mm and step back to 15 m.", "At f/2.8 the zone is just under a metre; one stop more fixes it."],
  },
  {
    id: "lens-macro-product",
    kind: "lens",
    lens: "Macro 90mm f/2.8",
    level: "advanced",
    title: "Macro lens, whole product sharp",
    brief: "E-commerce shot of a 30 cm vase: sharp from the label back to its sides, background soft.",
    setup: drill("FE 90mm F2.8 Macro G", { subject: "object", cameraHeight: 1.05, focal: 90, N: 2.8, distance: 0.5, bgDistance: 1 }),
    controls: ["aperture", "distance", "bgDistance"],
    goals: [
      { label: "Whole vase sharp, front to sides", check: productSharp },
      { label: "Background Soft or better", check: (o) => o.bgLevel.tone >= 2 },
    ],
    bonus: [
      { label: "Below the diffraction limit", check: (o) => !o.diffractionRisk },
      { label: "Product fills at least 40% of the height", check: (o) => o.subjectFrameFill >= 0.4 },
    ],
    hints: ["Close up, even f/11 is thin. Step back to about 1 m.", "Stop down to f/16, then push the background away."],
  },
];

export const ALL_CHALLENGES: Challenge[] = [...CHALLENGES, ...LENS_DRILLS];

export const challengeById = (id: string) => ALL_CHALLENGES.find((c) => c.id === id);

export function starsFor(c: Challenge, o: Optics, s: Setup): number {
  if (!c.goals.every((g) => g.check(o, s))) return 0;
  return 1 + (c.bonus[0].check(o, s) ? 1 : 0) + (c.bonus[1].check(o, s) ? 1 : 0);
}
