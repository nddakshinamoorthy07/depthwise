import type { Level } from "../state/app";

export type Term = { id: string; term: string; text: Record<Level, string>; formula?: string };

export const GLOSSARY: Term[] = [
  {
    id: "dof",
    term: "Depth of field",
    text: {
      beginner: "The slice of the scene that looks sharp. Thin slice = blurry background. Deep slice = everything sharp.",
      intermediate:
        "The range of distances that look acceptably sharp, from the near limit to the far limit. It is controlled by aperture, focal length, distance and sensor size.",
      advanced:
        "The range over which the blur disc stays below the circle of confusion. It is not symmetric: at normal distances about 1/3 lies in front of the focus plane and 2/3 behind it, and the far limit runs to infinity at the hyperfocal distance.",
    },
    formula: "near = H·s / (H + (s − f))   far = H·s / (H − (s − f))",
  },
  {
    id: "aperture",
    term: "Aperture (f-number)",
    text: {
      beginner: "The opening in the lens. A small number like f/1.8 is a big opening: blurry background and more light. A big number like f/11 keeps more of the scene sharp.",
      intermediate:
        "The f-number N is focal length divided by the opening diameter. Each full stop (f/2 → f/2.8 → f/4) halves the light. Background blur scales with 1/N.",
      advanced:
        "The entrance-pupil diameter is f/N, and the blur disc of an out-of-focus point is proportional to it. Stopping down also brings diffraction (Airy disk ≈ 1.342·N µm), which eventually softens everything.",
    },
    formula: "blur ∝ f² / N",
  },
  {
    id: "focal",
    term: "Focal length",
    text: {
      beginner: "How zoomed in the lens is. Small numbers (16 mm) are wide, big numbers (135 mm) are zoomed in. Zooming in makes the background look bigger and blurrier.",
      intermediate:
        "Sets the angle of view. At the same framing, a longer lens means standing further back. That enlarges the background relative to the subject, which is called compression, and the background blur grows with it.",
      advanced:
        "Blur-disc size goes with f². When you keep subject magnification constant, the total depth of field stays about the same, but the background blur disc still grows with f. Perspective depends only on camera position, not on the lens.",
    },
    formula: "vFOV = 2·atan(sensor height / 2f)",
  },
  {
    id: "distance",
    term: "Subject distance",
    text: {
      beginner: "How far you stand from your subject. Getting closer makes the background blurrier.",
      intermediate: "Depth of field grows roughly with the square of distance: double the distance and you get about 4× the depth.",
      advanced:
        "Total DoF ≈ 2·N·c·s²/f² when s is well below H. Close-up work (macro) shrinks DoF to millimetres; at the hyperfocal distance, far reaches infinity.",
    },
  },
  {
    id: "bgDistance",
    term: "Background distance",
    text: {
      beginner: "How far the background is behind your subject. Move your subject away from walls and trees for more blur.",
      intermediate: "The blur disc grows as the background moves further behind the focus plane. It levels off far away, towards a maximum of f²/(N·(s − f)).",
      advanced: "Background blur disc b(x) = f²·(x − s)/(N·x·(s − f)). As x → ∞ it approaches f²/(N·(s − f)), so separation matters most in the first few metres.",
    },
    formula: "b = f²·|x − s| / (N·x·(s − f))",
  },
  {
    id: "sensor",
    term: "Sensor size",
    text: {
      beginner: "Bigger camera sensors make blurry backgrounds easier. Phone sensors are tiny, so phones fake the blur with Portrait mode.",
      intermediate:
        "The crop factor compares a sensor to full frame (36×24 mm). For the same framing and f-number, a smaller sensor gives more depth of field. Multiply f-number by the crop factor to compare looks.",
      advanced:
        "At equal framing and viewing size, DoF scales with the crop factor. The equivalent look is (f·crop, N·crop). The CoC scales with the sensor diagonal (d/1500), which is why tiny sensors are so deep.",
    },
    formula: "crop = 43.27 / diagonal",
  },
  {
    id: "hyperfocal",
    term: "Hyperfocal distance",
    text: {
      beginner: "A special focus distance for landscapes: focus there and everything from half that distance to the horizon looks sharp.",
      intermediate: "Focusing at H gives sharpness from H/2 to infinity, which is the most depth of field you can get at that aperture.",
      advanced: "H = f + f²/(N·c). It's very sensitive to the CoC you choose; for large prints use a stricter CoC or focus a little beyond H.",
    },
    formula: "H = f + f² / (N·c)",
  },
  {
    id: "coc",
    term: "Circle of confusion",
    text: {
      beginner: "The tiniest blur your eye can't notice. Anything blurred less than this still looks sharp.",
      intermediate: "A blur spot size on the sensor, usually the sensor diagonal ÷ 1500 (about 0.029 mm on full frame). It defines what 'acceptably sharp' means.",
      advanced:
        "c is a viewing assumption, not a lens property: d/1500 suits roughly an 8×10″ print viewed at 25 cm. Pixel-peeping or large prints call for d/3000 or stricter; small screens tolerate d/1000.",
    },
    formula: "c = sensor diagonal / 1500",
  },
  {
    id: "equivalence",
    term: "Equivalence",
    text: {
      beginner: "Different cameras can make the same-looking photo with different numbers.",
      intermediate: "A 25 mm f/1.4 on Micro Four Thirds frames and blurs like a 50 mm f/2.8 on full frame. Multiply both by the crop factor.",
      advanced:
        "Equivalent images share angle of view, perspective, DoF and total light (with ISO scaled by crop²). Exposure (brightness per area) does not change with the sensor; image noise does.",
    },
    formula: "f_eq = f·crop   N_eq = N·crop",
  },
  {
    id: "diffraction",
    term: "Diffraction",
    text: {
      beginner: "Very small apertures (like f/22) make the whole picture a little soft. On a full-frame camera, f/8–f/11 is the sharpest safe choice for landscapes.",
      intermediate:
        "Light spreading through a tiny opening blurs fine detail. On full frame it starts to show past about f/11 and softens the whole image past about f/22. Smaller sensors hit both sooner: about f/7 and f/14 on APS-C, f/4 and f/8 on a 1-inch sensor.",
      advanced:
        "The Airy disc is about 1.342·N µm across (2.44·λ·N for green light). This app warns when it passes half the circle of confusion (fine detail softens, visible at 100% on high-resolution sensors) and when it passes the whole CoC (everything soft). Close up, use the effective aperture N·(1 + m).",
    },
    formula: "N_soft ≈ c / (2 × 0.001342)   N_limit ≈ c / 0.001342 (c in mm)",
  },
  {
    id: "bokeh",
    term: "Bokeh",
    text: {
      beginner: "The look of the blur. Small lights become soft balls of light.",
      intermediate: "Out-of-focus points of light take the shape of the aperture. Rounded blades give circles; fewer straight blades give polygons when stopped down.",
      advanced: "Each defocused point spreads into an image of the entrance pupil. Blade count, vignetting (cat's-eye shapes at the edges) and spherical aberration (onion rings, soap-bubble edges) shape the character.",
    },
  },
  {
    id: "portrait",
    term: "Portrait mode",
    text: {
      beginner: "Phones blur the background with software because their small lenses can't do it optically.",
      intermediate: "The phone estimates depth (from two cameras, dual pixels or AI), then blurs each part of the photo by an amount based on that depth.",
      advanced: "Computational bokeh is a depth-map-driven blur, the same idea as this simulator's renderer. Errors show up at hair, glasses and edges where the depth estimate is wrong.",
    },
  },
  {
    id: "focusOffset",
    term: "Focus error",
    text: {
      beginner: "What happens if the camera focuses on the wrong spot.",
      intermediate: "Shows missed focus: the sharp zone shifts away from your subject.",
      advanced: "Moves the focus plane while the subject stays put. Use it to see front/back focus and to practise focus-and-recompose or rack focus.",
    },
  },
  {
    id: "cameraHeight",
    term: "Camera height",
    text: {
      beginner: "How high you hold the camera.",
      intermediate: "Lower angles put more background sky or trees behind the subject; higher angles show more ground.",
      advanced: "Changes the perspective and what sits behind the subject. DoF is unchanged, because it depends on distance along the lens axis.",
    },
  },
  {
    id: "blades",
    term: "Aperture blades",
    text: {
      beginner: "The shape of the lens opening, which shapes the blur of lights.",
      intermediate: "Lenses use 5–11 blades. Fewer straight blades make polygon-shaped bokeh.",
      advanced: "Odd blade counts give 2n diffraction spikes on sun stars; even counts give n. Rounded blades keep circles until stopped down a few stops.",
    },
  },
  {
    id: "subject",
    term: "Subject size (people vs objects)",
    text: {
      beginner: "Small things make you stand close, and standing close makes the sharp zone very thin. A product shot at arm's length can have only a few millimetres in focus, while a person a few metres away has much more.",
      intermediate:
        "Depth of field depends on magnification, not on what the subject is. A 30 cm product fills the frame at under a metre, so the sharp zone shrinks to centimetres. That's why product photographers stop down to f/8–f/16 while portrait photographers shoot at f/1.8–f/2.8.",
      advanced:
        "Close up, DoF ≈ 2·N·c·(1 + m)/m², where m is magnification. Once m approaches 1:2, even f/16 gives only millimetres, and diffraction stops you closing down further. The usual fix is focus stacking: shoot several frames at different focus distances and merge them.",
    },
    formula: "DoF ≈ 2·N·c·(1 + m) / m²",
  },
  {
    id: "shutter",
    term: "Shutter speed",
    text: {
      beginner: "How long the camera looks. Fast (1/1000 s) freezes motion; slow (1/30 s) lets moving things and shaky hands blur.",
      intermediate:
        "Hand-held, stay at or above 1 / (equivalent focal length), for example 1/100 s with a 100 mm lens. Use 1/250 s for people walking, 1/1000 s or faster for sport and birds. Image stabilisation buys 3–5 stops for still subjects only.",
      advanced:
        "Motion blur in pixels ≈ subject speed × exposure time × pixels per metre at the subject. Shutter speed doesn't change depth of field, but opening the aperture by a stop lets you halve the exposure time at the same brightness.",
    },
  },
  {
    id: "exposure",
    term: "Exposure",
    text: {
      beginner: "How bright the photo is. A smaller hole (bigger f-number) lets in less light, so the camera needs a slower shutter or a higher ISO. That's the price of more depth.",
      intermediate:
        "Each full stop (f/5.6 → f/8) halves the light. The readout keeps the shutter fast enough for your subject (1/250 s for people, the hand-held rule for still objects) and raises ISO only as needed, then warns when even high ISO isn't enough.",
      advanced:
        "Shutter at ISO 100 = N² / 2^EV for the scene's exposure value (sun ≈ 15, cloudy ≈ 13, window light ≈ 9, lamps ≈ 7, night street ≈ 4). Close up it uses the effective aperture N·(1 + m). Noise is judged by full-frame-equivalent ISO (ISO × crop²).",
    },
    formula: "t = N² / 2^EV × 100 / ISO",
  },
  {
    id: "iso",
    term: "ISO",
    text: {
      beginner: "How much the camera brightens the picture. Low ISO (100) is cleanest; high ISO (6400) is brighter but grainy.",
      intermediate:
        "Aperture, shutter and ISO together set the exposure. When you stop down for more depth of field you lose light, so you either slow the shutter or raise the ISO. Modern full-frame cameras stay clean to about ISO 3200–6400.",
      advanced:
        "Noise comes mostly from the total light captured, so a bigger sensor at the equivalent f-number and ISO gives the same noise. That is the same equivalence that links depth of field across sensor sizes.",
    },
  },
  {
    id: "af",
    term: "Autofocus modes",
    text: {
      beginner: "Single AF locks focus once, for still things. Continuous AF keeps tracking, for people, pets and sport that move. Eye AF finds the eye for you.",
      intermediate:
        "With a thin depth of field, \"focus and recompose\" can miss: turning the camera moves the focus plane. Pick the AF point on the eye instead, or use eye or subject detection with continuous AF.",
      advanced:
        "At f/1.4 and 1.5 m an 85 mm lens has about ±1 cm of depth, which is less than the distance from eyelashes to ear. Back-button focus separates focusing from the shutter button, and manual focus with peaking or magnification suits macro and video.",
    },
  },
  {
    id: "magnification",
    term: "Magnification",
    text: {
      beginner: "How big the subject is on the sensor compared with real life. Filling the frame with a small thing means high magnification.",
      intermediate:
        "1:1 (\"life size\") means a 2 cm bug covers 2 cm of the sensor. Macro lenses reach 1:1. At the same magnification and f-number, depth of field is almost the same whatever the lens.",
      advanced:
        "m = f / (s − f). For DoF and bokeh what matters is m and the effective aperture. At 1:1 a lens set to f/8 behaves like f/16 for exposure and diffraction (N_eff = N·(1 + m)).",
    },
    formula: "m = f / (s − f)",
  },
];

export const termById = (id: string) => GLOSSARY.find((t) => t.id === id);
