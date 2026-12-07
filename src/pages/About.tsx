import { useEffect, useState } from "react";
import Icon from "../components/Icon";
import { Iris } from "../components/Widgets";
import { LESSONS } from "../content/lessons";
import { CHALLENGES, LENS_DRILLS } from "../content/challenges";
import { TECHNIQUES } from "../content/techniques";
import { GLOSSARY } from "../content/glossary";
import { CAMERAS, PHONES } from "../engine/gear";
import { CONTACT } from "../content/contact";


const STACK: { name: string; version: string; role: string }[] = [
  { name: "React", version: "18.3", role: "UI components and state (hooks, context, lazy-loaded pages)" },
  { name: "TypeScript", version: "5.6", role: "Strict typing for the optics engine, content and UI" },
  { name: "Vite", version: "5.4", role: "Dev server with hot reload, production bundling and code splitting" },
  { name: "three.js", version: "0.169", role: "WebGL rendering: the 3D park set, the director view and the multi-pass blur pipeline" },
  { name: "GLSL shaders", version: "WebGL 2", role: "Circle-of-confusion, tile dilation, aperture-shaped gather blur, bokeh sprites, ACES tone mapping" },
  { name: "transformers.js", version: "3.8", role: "Depth Anything V2 (small) running on-device via ONNX Runtime (WebGPU or WebAssembly)" },
  { name: "Vitest", version: "2.1", role: "Unit tests for the optics maths and that every lesson and brief is solvable" },
  { name: "Plain CSS", version: "custom properties", role: "Design system with light and dark themes, glass surfaces and camera-style widgets; no UI framework" },
  { name: "Browser storage", version: "IndexedDB + localStorage", role: "Your photo, masks and AI depth (IndexedDB); progress, level, units and theme (localStorage)" },
];

const STRUCTURE = `depthwise/
├─ index.html              entry page
├─ vite.config.ts          build config (relative base, vendor chunks)
├─ src/
│  ├─ main.tsx             React root and providers
│  ├─ App.tsx              top bar, hash router, lazy pages, cursor
│  ├─ styles.css           design system and all component styles
│  ├─ engine/              optics.ts (thin lens, DoF, macro, diffraction,
│  │                       exposure), gear.ts, lenses.ts, photoDepth.ts
│  ├─ render/              dofPipeline.ts (photo renderer), scene.ts (3D park),
│  │                       directorRenderer.ts, imageDof.ts, aiDepth.ts
│  ├─ components/          Lab, Controls, Readouts, Widgets (lens scales,
│  │                       iris, viewfinder), LiveView, SideMap, Cursor…
│  ├─ pages/               Home, Plan, Learn, Practice, Techniques,
│  │                       PhotoPage, Lab, Compare, Glossary, About
│  ├─ content/             lessons, challenges, techniques, plan, glossary
│  ├─ state/               app settings, router, your photo, share links
│  └─ data/                cameras, lenses, phones, sensors (JSON)
└─ dist/                   production build (after npm run build)`;

const SETUP: { title: string; text: string; cmd?: string }[] = [
  { title: "Install the prerequisites", text: "Node.js 18 or newer (20 LTS or later recommended) with npm, Git, and a modern browser with WebGL 2 (Chrome, Edge, Firefox or Safari 15+).", cmd: "node -v\nnpm -v" },
  { title: "Get the code", text: "Clone the repository from GitHub (or download it as a ZIP), then open a terminal in it.", cmd: "git clone https://github.com/nddakshinamoorthy07/depthwise.git\ncd depthwise" },
  { title: "Install dependencies", text: "Downloads React, three.js, transformers.js, Vite and the test runner into node_modules.", cmd: "npm install" },
  { title: "Start the dev server", text: "Opens at http://127.0.0.1:5173 with hot reload: edits show up instantly. Another port: npm run dev -- --port 5174.", cmd: "npm run dev" },
  { title: "Run the tests", text: "Checks the optics maths, the gear limits and that every lesson and brief starts unsolved and can be solved.", cmd: "npm test" },
  { title: "Build for production", text: "Type-checks, then writes a static site to dist/. The base path is relative, so it works from any folder or sub-path.", cmd: "npm run build\nnpm run preview" },
  { title: "Deploy", text: "Upload the dist/ folder to any static host: GitHub Pages, Netlify, Vercel, Cloudflare Pages or your own server. No backend or database is needed." },
];

const TROUBLE = [
  { q: "The photo or 3D view stays black", a: "WebGL is switched off or unavailable. Turn on hardware acceleration in your browser settings and reload." },
  { q: "Port 5173 is already in use", a: "Run npm run dev -- --port 5174 (any free port works)." },
  { q: "Auto depth (AI) is slow the first time", a: "The model (about 27 MB, or 50 MB on WebGPU) downloads once from Hugging Face, then it is cached and works offline. Your photo never leaves the device." },
  { q: "I want to start over", a: "Clear this site's data in your browser settings: it removes saved progress and your uploaded photo." },
];

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="code-block">
      <pre><code>{code}</code></pre>
      <button type="button" className="code-copy" onClick={() => {
        navigator.clipboard?.writeText(code).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); });
      }}>{copied ? "Copied" : "Copy"}</button>
    </div>
  );
}

const TOPICS = ["Bug or something broken", "Idea or feature request", "Lesson or content", "Praise", "Other"];

/** Feedback goes straight to the creator's inbox through the visitor's own email app: no server, no tracking. */
export function FeedbackForm() {
  const [name, setName] = useState("");
  const [topic, setTopic] = useState(TOPICS[1]);
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const ok = message.trim().length >= 10;

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    const subject = `[Depthwise] ${topic}`;
    const body = [
      message.trim(),
      "",
      "—",
      `Topic: ${topic}`,
      rating ? `Rating: ${rating} / 5` : null,
      name.trim() ? `From: ${name.trim()}` : null,
      "Sent from the Depthwise feedback form",
    ].filter((l) => l !== null).join("\n");
    window.location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    <form className="feedback-form" onSubmit={send}>
      <div className="fb-row">
        <label className="fb-field">
          <span>Your name <small>(optional)</small></span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="How should I address you?" autoComplete="name" />
        </label>
        <label className="fb-field">
          <span>Topic</span>
          <select value={topic} onChange={(e) => setTopic(e.target.value)}>
            {TOPICS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
      </div>
      <div className="fb-field">
        <span id="fb-rating">How useful is Depthwise? <small>(optional)</small></span>
        <div className="fb-rating" role="radiogroup" aria-labelledby="fb-rating">
          {[1, 2, 3, 4, 5].map((r) => (
            <button key={r} type="button" role="radio" aria-checked={rating === r} aria-label={`${r} out of 5`}
              className={r <= rating ? "on" : ""} onClick={() => setRating(rating === r ? 0 : r)}>
              <Iris N={[16, 8, 4, 2.8, 1.4][r - 1]} blades={6} size={34} title={`${r} out of 5`} />
            </button>
          ))}
          <span className="muted small">{rating ? ["Not useful", "A little", "Useful", "Very useful", "Love it"][rating - 1] : "Tap an aperture"}</span>
        </div>
      </div>
      <label className="fb-field">
        <span>Message</span>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} required
          placeholder="What worked, what confused you, what you'd like to see next…" />
      </label>
      <div className="fb-actions">
        <button type="submit" className="btn primary lg" disabled={!ok}><Icon name="arrow" size={18} /> Send feedback</button>
        <span className="muted small">Opens your email app with the message ready to send to {CONTACT.email}.</span>
      </div>
      {sent && (
        <p className="note info" role="status">
          Your email app should open now. If nothing happened,{" "}
          <button type="button" className="linkish" onClick={() => {
            navigator.clipboard?.writeText(CONTACT.email).then(() => setCopied(true));
          }}>{copied ? "address copied" : "copy the address"}</button> and send it from any email account.
        </p>
      )}
    </form>
  );
}

/** focus: the id of a section to scroll to on open ("feedback", "setup", "contact") */
export default function About({ focus }: { focus?: string | null }) {
  useEffect(() => {
    if (focus) window.setTimeout(() => document.getElementById(focus)?.scrollIntoView({ block: "start" }), 80);
  }, [focus]);
  const counts = [
    { n: LESSONS.length, l: "lessons" },
    { n: TECHNIQUES.length, l: "technique guides" },
    { n: CHALLENGES.length + LENS_DRILLS.length, l: "briefs and drills" },
    { n: GLOSSARY.length, l: "glossary terms" },
    { n: CAMERAS.length + PHONES.length, l: "cameras and phones" },
  ];

  return (
    <div className="page about">
      <header className="about-hero">
        <Iris N={2} blades={9} size={84} />
        <div>
          <span className="eyebrow">About the project</span>
          <h1>Depthwise</h1>
          <p className="lead">A free, in-browser camera school that teaches depth of field by letting you see it: physically accurate blur, real lenses, a 3D set and your own photos.</p>
        </div>
      </header>

      <dl className="stat-strip about-stats">
        {counts.map((c) => <div key={c.l}><dt>{c.l}</dt><dd>{c.n}</dd></div>)}
      </dl>

      <section className="about-grid">
        <div className="card">
          <span className="tile-icon"><Icon name="spark" /></span>
          <h2>What it is</h2>
          <p>Depthwise is a depth-of-field simulator and course in one. Change the aperture, focal length, distance or camera and watch two views update together: a rendered photo where every pixel is blurred by its true blur-disc size, and an orbitable 3D set showing the camera, the focus plane and the sharp zone. Upload your own photo and the same optics blur it live.</p>
        </div>
        <div className="card">
          <span className="tile-icon"><Icon name="target" /></span>
          <h2>The goal</h2>
          <p>Most people learn depth of field from tables and diagrams, then still get blurry noses and flat backgrounds. The goal is to make it intuitive by doing: cause and effect you can see instantly, a path from first phone portrait to hyperfocal maths, and practice with the lenses people actually own. It stays free, works in any modern browser, and keeps your photos on your device.</p>
        </div>
      </section>

      <section className="section">
        <div className="section-head"><span className="eyebrow">Inside</span><h2>Features</h2></div>
        <ul className="feature-list">
          <li><b>Live photo with real optics.</b> Thin-lens depth of field, aperture-shaped bokeh, macro magnification, diffraction and exposure (shutter and ISO) for the chosen light.</li>
          <li><b>3D director view.</b> Orbit the set and see the view cone, the focus plane and the depth-of-field volume.</li>
          <li><b>Your own photos.</b> Paint the subject or use on-device AI depth, then use your photo across every lesson and brief.</li>
          <li><b>Learning path.</b> A personal plan, {LESSONS.length} lessons in three levels, {TECHNIQUES.length} technique guides, shooting briefs and lens drills scored with stars.</li>
          <li><b>Real gear.</b> {CAMERAS.length} camera bodies with their lenses (closest focus, smallest aperture, variable-aperture zooms) and {PHONES.length} phones with Portrait mode.</li>
          <li><b>Compare and share.</b> Two setups side by side with framing match, and share links for any Lab setup.</li>
        </ul>
      </section>

      <section className="section">
        <div className="section-head"><span className="eyebrow">Under the hood</span><h2>How it works</h2></div>
        <ol className="pipeline">
          <li><b>Optics engine</b><span>Hyperfocal distance, near and far limits, blur-disc size, field of view and equivalence from the thin-lens equations; macro lenses shorten their focal length as they focus; one diffraction rule everywhere.</span></li>
          <li><b>Scene render</b><span>three.js draws the park at golden hour into an HDR buffer with depth, lit by the sun and an environment map of the sky.</span></li>
          <li><b>Blur pipeline</b><span>Shaders turn depth into a signed blur radius per pixel, spread foreground blur over its neighbours, gather with an aperture-shaped kernel, add bokeh highlights, then tone-map.</span></li>
          <li><b>Your photo</b><span>Painted masks, a ground plane or an AI depth map give each pixel a distance, then the same pipeline blurs it.</span></li>
        </ol>
      </section>

      <section className="section">
        <div className="section-head"><span className="eyebrow">Built with</span><h2>Tech stack</h2></div>
        <div className="table-wrap card stack-card">
          <table className="cmp-table">
            <thead><tr><th>Technology</th><th>Version</th><th>Used for</th></tr></thead>
            <tbody>
              {STACK.map((t) => (
                <tr key={t.name}><th>{t.name}</th><td className="mono">{t.version}</td><td>{t.role}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">No backend, database or tracking: it is a static site, so hosting is free on any static host.</p>
      </section>

      <section className="section">
        <div className="section-head"><span className="eyebrow">Code map</span><h2>Project structure</h2></div>
        <CodeBlock code={STRUCTURE} />
      </section>

      <section className="section" id="setup">
        <div className="section-head"><span className="eyebrow">Run it yourself</span><h2>Complete setup guide</h2></div>
        <ol className="setup-steps">
          {SETUP.map((s) => (
            <li key={s.title}>
              <b>{s.title}</b>
              <p>{s.text}</p>
              {s.cmd && <CodeBlock code={s.cmd} />}
            </li>
          ))}
        </ol>
        <h3 className="trouble-head">Troubleshooting</h3>
        <div className="trouble">
          {TROUBLE.map((t) => (
            <details key={t.q} className="card">
              <summary>{t.q}</summary>
              <p>{t.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head"><span className="eyebrow">Next</span><h2>Roadmap</h2></div>
        <ul className="feature-list">
          <li>Install as an app that works offline (PWA).</li>
          <li>Live camera preview with the simulated blur.</li>
          <li>Streaks, certificates and a teacher dashboard for classes.</li>
          <li>A gear editor so you can add your own camera and lenses.</li>
        </ul>
      </section>

      <section className="section creator" id="contact">
        <div className="card creator-card">
          <div className="creator-avatar" aria-hidden="true">{CONTACT.name.split(" ").slice(0, 2).map((w) => w[0]).join("")}</div>
          <div className="creator-info">
            <span className="eyebrow">Created by</span>
            <h2>{CONTACT.name}</h2>
            <p className="muted">Designed and built Depthwise. Questions, collaborations or ideas are welcome.</p>
            <div className="row">
              <a className="btn glass" href={`mailto:${CONTACT.email}`}><Icon name="mail" size={18} /> {CONTACT.email}</a>
              <a className="btn glass" href={CONTACT.linkedin} target="_blank" rel="noopener noreferrer"><Icon name="linkedin" size={18} /> LinkedIn</a>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="feedback">
        <div className="section-head">
          <span className="eyebrow">Your voice</span>
          <h2>Send feedback</h2>
          <p className="muted">Found a bug, confused by a lesson, or want a feature? Tell me: every message is read.</p>
        </div>
        <div className="card feedback-card">
          <FeedbackForm />
        </div>
      </section>
    </div>
  );
}
