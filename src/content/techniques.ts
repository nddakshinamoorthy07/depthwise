// Technique guides: how depth of field (and the rest of the camera) changes with what you photograph.
import { DEFAULT_SETUP, SUBJECTS, type Setup, type SubjectKind } from "../engine/optics";
import { selectPhone } from "../engine/gear";
import type { Level } from "../state/app";

export type Technique = {
  id: string;
  title: string;
  subject: SubjectKind; // which 3D subject the preset uses
  tagline: string;
  /** what makes this subject different from the others */
  why: string;
  recipe: { label: string; value: string }[];
  steps: Record<Level, string[]>;
  mistakes: string[];
  lenses: string[];
  preset: Setup;
  lessons: string[];
  challenges: string[];
};

const P = (p: Partial<Setup>): Setup => ({ ...DEFAULT_SETUP, ...p });
const O = (p: Partial<Setup>): Setup => P({ subject: "object", cameraHeight: SUBJECTS.object.cameraHeight, ...p });

export const TECHNIQUES: Technique[] = [
  {
    id: "portrait",
    title: "Portraits",
    subject: "person",
    tagline: "One person, sharp eyes, soft background.",
    why: "A face has depth: the nose is about 3 cm in front of the eyes and the ears 10 cm behind. Close up and wide open, the sharp zone can be thinner than that, so where you focus matters as much as the aperture. People also move and blink, so the shutter speed must freeze small movements.",
    recipe: [
      { label: "Lens", value: "50–135 mm (full frame), or a phone's 2–5× lens" },
      { label: "Aperture", value: "f/1.8–f/2.8 head-and-shoulders; f/4 if the face is turned" },
      { label: "Distance", value: "1.2–3 m; background 3 m or more behind" },
      { label: "Shutter", value: "1/250 s or faster" },
      { label: "ISO", value: "Auto, capped at 6400" },
      { label: "Focus", value: "Eye AF, continuous (AF-C)" },
    ],
    steps: {
      beginner: ["Use Portrait mode on a phone, or the lowest f-number on a camera.", "Step closer so the person fills the frame.", "Move them away from walls: the more space behind them, the softer it gets.", "Tap the eye to focus."],
      intermediate: ["Pick 85 mm for flattering proportions; 35 mm only for environmental portraits.", "At f/1.4 under 2 m, check the near eye is the sharp one.", "Keep the background 3–5× further away than the subject.", "Shoot bursts to beat blinks."],
      advanced: ["Rule of thumb: DoF ≈ 2Nc·s²/f². At 85 mm f/1.8 and 1.5 m that is about 2 cm, so turn the face square to the camera or stop to f/2.8.", "Watch for background highlights: they become aperture-shaped bokeh.", "For groups of two at different distances, focus a third of the way into the gap."],
    },
    mistakes: ["Focusing on the nose or eyebrows at f/1.4", "Background too close, so it stays busy", "Too wide a lens close up, which distorts the face", "Shutter too slow for a laughing subject"],
    lenses: ["FE 85mm F1.4 GM II", "RF 85mm F1.2 L", "Z 85mm f/1.2 S", "XF 56mm F1.2 R WR", "50mm f/1.8 'nifty fifty'"],
    preset: P({ focal: 85, N: 1.8, distance: 2.2, bgDistance: 6 }),
    lessons: ["aperture-blur", "background", "focus-on-eyes"],
    challenges: ["dreamy-portrait", "lens-85-headshot"],
  },
  {
    id: "product",
    title: "Products & objects",
    subject: "object",
    tagline: "Small things, shot close, sharp from front to back.",
    why: "Small objects make you stand close, and standing close makes the sharp zone tiny. A 30 cm bottle at 60 cm with a 50 mm lens at f/1.8 has about 1 cm in focus, so the label is sharp but the cap is not. Product photographers therefore stop down to f/8–f/16, use a tripod and add light, which is the opposite of portrait thinking.",
    recipe: [
      { label: "Lens", value: "50–100 mm, or a macro lens for small items" },
      { label: "Aperture", value: "f/8–f/16 so the whole product is sharp" },
      { label: "Distance", value: "0.5–1.5 m; background 1 m or more behind for separation" },
      { label: "Shutter", value: "Anything on a tripod; 1/125 s hand-held" },
      { label: "ISO", value: "100–400 (use lights or a long exposure, not ISO)" },
      { label: "Focus", value: "Single AF or manual, on the front third of the product" },
    ],
    steps: {
      beginner: ["Put the object on a table near a window.", "Stand back a little and zoom in rather than getting very close.", "Use f/8 on a camera, or the normal photo mode on a phone (not Portrait mode).", "Use a plain background a metre or more behind."],
      intermediate: ["Work out the product's depth and check the Result panel shows a sharp zone at least that deep.", "Focus about a third of the way into the product; more DoF falls behind the focus point than in front.", "Separate it from the background with distance, not just aperture."],
      advanced: ["At magnification m, DoF ≈ 2Nc(1+m)/m². Close up, every stop of aperture only buys a little depth.", "Mind diffraction: fine detail softens past about f/11 on full frame (f/7 on APS-C) and everything goes soft past about f/22 (f/14). Close up, judge it by the effective aperture N·(1 + m).", "For more depth than that, focus-stack 5–20 frames."],
    },
    mistakes: ["Shooting wide open, so only the label is sharp", "Going past the diffraction limit at f/22+", "Background too close, so you can't separate it", "Using phone Portrait mode, which cuts around edges badly on objects"],
    lenses: ["FE 90mm F2.8 Macro G", "50mm f/1.8", "24-70mm f/2.8 at 70 mm"],
    preset: O({ focal: 90, N: 8, distance: 1.2, bgDistance: 1.5 }),
    lessons: ["people-vs-objects", "close-up"],
    challenges: ["lens-macro-product"],
  },
  {
    id: "food",
    title: "Food",
    subject: "object",
    tagline: "The hero bite sharp, the table melting away.",
    why: "Food is shot from 40–80 cm, so depth of field is thin, but you usually want only the front of the dish sharp. Angle matters: from overhead everything is the same distance and all sharp; at 45° the front is sharp and the back falls away.",
    recipe: [
      { label: "Lens", value: "50–100 mm; phone 2× lens" },
      { label: "Aperture", value: "f/2.8–f/4 at 45°; f/5.6–f/8 overhead" },
      { label: "Distance", value: "0.4–0.8 m" },
      { label: "Shutter", value: "1/125 s hand-held" },
      { label: "ISO", value: "Low; use window light" },
      { label: "Focus", value: "Front edge of the main dish" },
    ],
    steps: {
      beginner: ["Shoot near a window with the light from the side or behind.", "For a 45° angle, use a low f-number and focus on the front of the plate.", "For a flat-lay from overhead, use f/5.6 or more."],
      intermediate: ["At 45°, the plate's depth runs away from you. Check the Result panel's sharp zone covers the part you want.", "Keep props further back so they blur into shapes."],
      advanced: ["Tilt-shift lenses tilt the focus plane to lie along the table (the Scheimpflug principle), which the thin-lens model here doesn't show."],
    },
    mistakes: ["Overhead shot at f/1.8, so the edges look soft from field curvature", "Focusing on the middle of the plate at 45°"],
    lenses: ["FE 90mm F2.8 Macro G", "50mm f/1.8", "Phone 2× lens"],
    preset: O({ focal: 50, N: 2.8, distance: 0.7, bgDistance: 1 }),
    lessons: ["people-vs-objects"],
    challenges: [],
  },
  {
    id: "pet",
    title: "Pets",
    subject: "person",
    tagline: "Get down to their eye level and freeze the action.",
    why: "Pets move constantly and have long snouts: a dog's nose can be 15 cm in front of its eyes, much more than a human's. Wide open, either the nose or the eyes will be soft. You need eye-detection AF, a fast shutter and usually a little more depth than for a human portrait.",
    recipe: [
      { label: "Lens", value: "50–200 mm; a tele lets you stay back" },
      { label: "Aperture", value: "f/2.8–f/4 (more for long snouts)" },
      { label: "Distance", value: "1–4 m, camera at their eye height" },
      { label: "Shutter", value: "1/500 s; 1/1000 s+ for running" },
      { label: "ISO", value: "Auto" },
      { label: "Focus", value: "Animal eye AF, continuous" },
    ],
    steps: {
      beginner: ["Get down to their eye level.", "Use burst mode and a fast shutter.", "Use f/2.8–f/4 rather than the widest aperture so the whole face is sharp."],
      intermediate: ["Lower the camera height control to 0.5 m and see how the background changes.", "Turn on animal eye AF and continuous focus."],
      advanced: ["A 15 cm snout at 1.5 m and 85 mm needs about f/8 to be sharp from eyes to nose. Choose which one you want sharp, or step back and crop."],
    },
    mistakes: ["Shooting from human height, looking down", "f/1.4 with a long snout: sharp nose, soft eyes", "Shutter too slow"],
    lenses: ["70-200mm f/2.8", "85mm f/1.8", "135mm f/1.8"],
    preset: P({ focal: 85, N: 2.8, distance: 2.5, bgDistance: 6, cameraHeight: 0.5 }),
    lessons: ["focus-on-eyes"],
    challenges: ["lens-135-compression"],
  },
  {
    id: "group",
    title: "Groups",
    subject: "person",
    tagline: "Every face sharp, front row to back.",
    why: "A group has depth: two rows can be a metre apart. The sharp zone has to cover all of it, so groups need more depth of field than single portraits. Step back or stop down.",
    recipe: [
      { label: "Lens", value: "35–70 mm" },
      { label: "Aperture", value: "f/4–f/8" },
      { label: "Distance", value: "4–8 m" },
      { label: "Shutter", value: "1/200 s" },
      { label: "ISO", value: "Auto" },
      { label: "Focus", value: "About one third of the way into the group" },
    ],
    steps: {
      beginner: ["Use f/5.6 or more.", "Step back rather than using a very wide lens up close.", "Focus on someone in the front row, slightly towards the middle."],
      intermediate: ["Focus a third of the way into the group: about one third of the depth falls in front of focus and two thirds behind.", "Check the sharp zone covers both rows in the side map."],
      advanced: ["Calculate: DoF ≈ 2Nc·s²/f² must exceed the row spacing. At 50 mm and 5 m, f/4 gives about 2.3 m."],
    },
    mistakes: ["Shooting a group at f/1.8", "Focusing on the back row"],
    lenses: ["24-70mm f/2.8", "35mm f/1.8", "50mm f/1.8"],
    preset: P({ focal: 50, N: 4, distance: 5, bgDistance: 8 }),
    lessons: ["groups", "stops"],
    challenges: ["group-two-rows"],
  },
  {
    id: "landscape",
    title: "Landscapes & travel",
    subject: "person",
    tagline: "Sharp from the flowers at your feet to the mountains.",
    why: "Landscapes put the subject at infinity and often include something close in the foreground. The aim is the opposite of a portrait: maximum depth of field. Wide lenses and focusing at the hyperfocal distance get everything sharp without going past the diffraction limit.",
    recipe: [
      { label: "Lens", value: "14–35 mm" },
      { label: "Aperture", value: "f/8–f/11 (f/5.6 on small sensors)" },
      { label: "Distance", value: "Focus at the hyperfocal distance" },
      { label: "Shutter", value: "Tripod: anything; hand-held 1/(2×focal)" },
      { label: "ISO", value: "100" },
      { label: "Focus", value: "Manual or single AF on a point at the hyperfocal distance" },
    ],
    steps: {
      beginner: ["Use a wide lens and f/8–f/11.", "Focus about a third of the way into the scene, not on the horizon.", "Use a tripod or lean on something at slow shutter speeds."],
      intermediate: ["Read the hyperfocal distance in the Result panel and focus there: everything from half that distance to infinity is sharp.", "Stay around f/8–f/11 on full frame: past f/11 diffraction starts to soften fine detail, and past about f/22 the whole image."],
      advanced: ["H = f²/(N·c) + f. For 24 mm f/8 on full frame, H ≈ 2.5 m, so sharp from 1.25 m to ∞.", "On a 1-inch sensor softening starts around f/4 and the limit is about f/8, so use the focal length, not the aperture, for depth."],
    },
    mistakes: ["Focusing on the horizon, which wastes half the depth", "f/22 for 'maximum sharpness': diffraction makes it softer", "Forgetting a foreground"],
    lenses: ["16-35mm f/2.8", "24-70mm f/2.8", "Phone 0.5× ultra-wide"],
    preset: P({ focal: 24, N: 8, distance: 2.5, bgDistance: 15 }),
    lessons: ["hyperfocal", "diffraction"],
    challenges: ["all-sharp", "hyperfocal-hike", "lens-1635-landscape"],
  },
  {
    id: "street",
    title: "Street",
    subject: "person",
    tagline: "Zone focus and shoot without looking.",
    why: "Street moments last a second. Instead of autofocusing on each person, street photographers pre-set a sharp zone (for example 2–6 m) and shoot anything that walks into it. That needs a fairly deep depth of field, so f/8 and a 28–35 mm lens are classic.",
    recipe: [
      { label: "Lens", value: "28–35 mm" },
      { label: "Aperture", value: "f/8" },
      { label: "Distance", value: "Pre-focus at about 3 m" },
      { label: "Shutter", value: "1/500 s" },
      { label: "ISO", value: "Auto" },
      { label: "Focus", value: "Manual zone focus" },
    ],
    steps: {
      beginner: ["Set f/8 and focus on something about 3 m away.", "Everything from roughly 2 m to 7 m will be sharp; shoot when people step into that zone."],
      intermediate: ["Use the Result panel to tune your zone: closer focus gives a nearer, shorter zone."],
      advanced: ["Zone limits come straight from the near/far formulas. Mark your lens's focus ring or use the hyperfocal scale."],
    },
    mistakes: ["Waiting for autofocus and missing the moment", "Too slow a shutter for walking people"],
    lenses: ["FE 35mm F1.8", "Z 40mm f/2", "Fujifilm X100VI built-in 23mm"],
    preset: P({ focal: 35, N: 8, distance: 3, bgDistance: 6 }),
    lessons: ["stops", "hyperfocal"],
    challenges: ["lens-35-zone"],
  },
  {
    id: "sports",
    title: "Sports & action",
    subject: "person",
    tagline: "Freeze the moment, keep the athlete in the zone.",
    why: "Athletes move towards and away from you, so a razor-thin sharp zone means missed shots. Long lenses from far away still give a soft background, so you can afford f/2.8–f/4 and still have a metre or more of depth.",
    recipe: [
      { label: "Lens", value: "70–200 mm or longer" },
      { label: "Aperture", value: "f/2.8–f/4" },
      { label: "Distance", value: "10–30 m" },
      { label: "Shutter", value: "1/1000–1/2000 s" },
      { label: "ISO", value: "Auto, high is fine" },
      { label: "Focus", value: "Continuous AF with tracking" },
    ],
    steps: {
      beginner: ["Use the longest lens you have and 1/1000 s.", "Turn on continuous AF and follow the player."],
      intermediate: ["Check the sharp zone is at least 1 m deep at your distance.", "Background distance does the separation for you at 200 mm."],
      advanced: ["Depth grows with s², so at 20 m even 200 mm f/2.8 gives over a metre of depth."],
    },
    mistakes: ["Single AF on a moving athlete", "1/250 s: motion blur"],
    lenses: ["70-200mm f/2.8", "RF-S 55-210mm"],
    preset: P({ focal: 200, N: 2.8, distance: 15, bgDistance: 10 }),
    lessons: ["compression"],
    challenges: ["lens-70200-sports"],
  },
  {
    id: "macro",
    title: "Macro & close-up",
    subject: "object",
    tagline: "Millimetres of focus, and how to get more.",
    why: "Close-up, depth of field is measured in millimetres even at f/11, because magnification is high. You can't stop down forever because diffraction blurs everything, so macro photographers use focus stacking and keep the camera parallel to the subject.",
    recipe: [
      { label: "Lens", value: "90–105 mm macro" },
      { label: "Aperture", value: "f/8–f/16" },
      { label: "Distance", value: "25–50 cm" },
      { label: "Shutter", value: "Flash or tripod" },
      { label: "ISO", value: "Low with flash" },
      { label: "Focus", value: "Manual: rock slightly forward and back" },
    ],
    steps: {
      beginner: ["Get as close as the lens allows and use f/11.", "Keep the camera parallel to the flat side of the subject."],
      intermediate: ["Every halving of distance roughly quarters the depth of field. Check the Result panel."],
      advanced: ["Effective aperture is N·(1 + m): at 1:1, f/8 behaves like f/16 for diffraction and exposure.", "Stack frames for more depth."],
    },
    mistakes: ["f/32 for depth: soft from diffraction", "Hand-holding at 1/30 s"],
    lenses: ["FE 90mm F2.8 Macro G"],
    preset: O({ focal: 90, N: 8, distance: 0.35, bgDistance: 1 }),
    lessons: ["close-up", "diffraction"],
    challenges: ["lens-macro-product"],
  },
  {
    id: "night",
    title: "Night & bokeh lights",
    subject: "person",
    tagline: "Turn city lights into big glowing balls.",
    why: "Small bright lights far behind the subject become discs the size of the blur circle. The bigger the blur, the bigger the balls, and the aperture blades decide their shape. Wide apertures also help with the low light.",
    recipe: [
      { label: "Lens", value: "50–135 mm fast prime" },
      { label: "Aperture", value: "Wide open (f/1.2–f/2)" },
      { label: "Distance", value: "Close subject, lights far behind" },
      { label: "Shutter", value: "1/125 s" },
      { label: "ISO", value: "1600–6400" },
      { label: "Focus", value: "Eye AF" },
    ],
    steps: {
      beginner: ["Stand close, put the lights far behind, open the aperture fully."],
      intermediate: ["Bokeh size ≈ the blur disc. Longer lenses and further lights give bigger balls."],
      advanced: ["Stopping down a bladed lens turns circles into polygons; try the aperture-shape control."],
    },
    mistakes: ["Lights too close behind the subject", "Stopping down, which turns the balls into small polygons"],
    lenses: ["85mm f/1.4", "135mm f/1.8"],
    preset: P({ focal: 85, N: 1.4, distance: 1.8, bgDistance: 10 }),
    lessons: ["bokeh-shape", "background"],
    challenges: [],
  },
  {
    id: "video",
    title: "Video & focus pulls",
    subject: "person",
    tagline: "Move the audience's eye by moving focus.",
    why: "In video the sharp zone moves during the shot. A focus pull (rack focus) shifts attention from one subject to another. Cinematographers often use a little more depth than photographers so actors can move without going soft.",
    recipe: [
      { label: "Lens", value: "35–85 mm" },
      { label: "Aperture", value: "f/2.8–f/4" },
      { label: "Distance", value: "1.5–4 m" },
      { label: "Shutter", value: "Twice the frame rate (1/50 s at 25 fps)" },
      { label: "ISO", value: "Native ISO; use ND filters outdoors" },
      { label: "Focus", value: "Manual or AF with a slow transition" },
    ],
    steps: {
      beginner: ["In the Lab, try the Focus pull animation and watch the green focus sheet travel."],
      intermediate: ["Use ND filters to keep f/2.8 in daylight at a 1/50 s shutter."],
      advanced: ["Real lenses 'breathe' (the framing shifts as focus changes); this simulator doesn't model that."],
    },
    mistakes: ["f/1.4 with a moving actor", "Fast shutter in video, which looks choppy"],
    lenses: ["35mm f/1.8", "24-70mm f/2.8"],
    preset: P({ focal: 50, N: 2.8, distance: 2, bgDistance: 4 }),
    lessons: ["focus-pull"],
    challenges: ["rack-focus"],
  },
  {
    id: "phone",
    title: "Phone photography",
    subject: "person",
    tagline: "Real blur from a tiny sensor, and when to fake it.",
    why: "Phone sensors are small, so at the same framing they have 4–7× more depth of field than full frame. You only get real optical blur by getting very close or using the telephoto lens. Portrait mode fakes it with software, which is great for people but can cut badly around hair, glasses and objects.",
    recipe: [
      { label: "Lens", value: "2–5× telephoto for people, 1× for close objects" },
      { label: "Aperture", value: "Fixed: use distance instead" },
      { label: "Distance", value: "As close as the phone will focus" },
      { label: "Shutter", value: "Automatic" },
      { label: "ISO", value: "Automatic" },
      { label: "Focus", value: "Tap to focus; tap and hold to lock" },
    ],
    steps: {
      beginner: ["For people, use Portrait mode with the 2× or 3× lens.", "For flowers and food, get close with the 1× lens for real blur."],
      intermediate: ["Compare the phone with full frame on the Compare page and see the equivalent aperture."],
      advanced: ["Equivalent f-number = N × crop factor: an f/1.8 main camera on a 1/1.28″ sensor behaves like f/6.3 on full frame."],
    },
    mistakes: ["Portrait mode on glasses or hair against a busy background", "Zooming digitally instead of switching lenses"],
    lenses: ["Main 1×", "Telephoto 5×"],
    preset: { ...selectPhone(P({ distance: 1.5, bgDistance: 4 }), "iphone-16-pro"), portraitMode: true, virtualN: 2 },
    lessons: ["phones", "equivalence"],
    challenges: ["phone-real-blur"],
  },
];

export const techniqueById = (id: string) => TECHNIQUES.find((t) => t.id === id);

/** Camera fundamentals that every guide builds on. */
export const FUNDAMENTALS: { id: string; title: string; points: string[]; term?: string }[] = [
  {
    id: "exposure",
    title: "The exposure triangle",
    term: "aperture",
    points: [
      "Aperture (f-number) sets depth of field and how much light gets in.",
      "Shutter speed sets motion blur. Hand-held, keep it at or above 1 / focal length.",
      "ISO brightens the image after capture, at the cost of noise.",
      "Opening the aperture one stop lets you use a shutter twice as fast, or half the ISO.",
    ],
  },
  {
    id: "focus",
    title: "Focus modes",
    term: "af",
    points: [
      "Single AF (AF-S) for still subjects; continuous AF (AF-C) for anything moving.",
      "Eye detection is the fastest way to nail shallow-depth portraits.",
      "\"Focus and recompose\" shifts the focus plane at wide apertures. Move the AF point instead.",
      "Manual focus with peaking is best for macro and video.",
    ],
  },
  {
    id: "lens",
    title: "Choosing a focal length",
    term: "focal",
    points: [
      "Ultra-wide (14–24 mm): landscapes, interiors, big skies.",
      "Standard (35–50 mm): street, travel, everyday, environmental portraits.",
      "Short tele (85–135 mm): portraits, headshots, details.",
      "Tele (200 mm+): sport, wildlife, compressed backgrounds.",
      "Macro (90–105 mm macro): products, insects, flowers.",
    ],
  },
  {
    id: "subject",
    title: "Subject size changes everything",
    term: "subject",
    points: [
      "Smaller subjects mean you stand closer, which means less depth of field.",
      "People: f/1.8–f/2.8 is enough to isolate them. Products: f/8–f/16 to keep them sharp.",
      "Long snouts and turned faces need more depth than you think.",
      "Landscapes put the subject at infinity: focus at the hyperfocal distance.",
    ],
  },
  {
    id: "composition",
    title: "Composition with focus",
    points: [
      "The eye goes to the sharpest, brightest part of the frame, so put that where you want attention.",
      "Use foreground blur to frame a subject (like the branch in the 3D set).",
      "Background distance is a composition choice: move the subject away from walls.",
      "Rule of thirds: put the eye on a third line, not dead centre.",
    ],
  },
  {
    id: "steady",
    title: "Holding steady",
    term: "shutter",
    points: [
      "Elbows in, exhale, squeeze the shutter.",
      "Stabilisation helps with your shake, not the subject's movement.",
      "Use a tripod for landscapes, products and night shots.",
    ],
  },
];
