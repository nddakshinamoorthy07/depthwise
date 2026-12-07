import { useState } from "react";
import PhotoView from "./PhotoView";
import ImageDofView from "./ImageDofView";
import { focusOffsetAt, usePhoto } from "../state/photo";
import type { Setup } from "../engine/optics";

/** "3D scene | My photo" switch for any photo panel. Without an uploaded photo it links to the upload page. */
export function SourceSwitch() {
  const { photo, source, setSource, restoring } = usePhoto();
  if (restoring && !photo) return null;
  if (!photo || photo.sample) return <a className="small" href="#/photo">Use your own photo →</a>;
  return (
    <div className="seg seg-sm" role="group" aria-label="Show on">
      <button type="button" aria-pressed={source === "scene"} onClick={() => setSource("scene")}>3D scene</button>
      <button type="button" aria-pressed={source === "photo"} onClick={() => setSource("photo")}>My photo</button>
    </div>
  );
}

const SUBJECT_NAME = { person: "a person", object: "a product or object" } as const;

/** Is the user's photo the right picture for this setup? (A brief about a vase shouldn't show a portrait.) */
export function usePhotoFits(setup: Setup) {
  const { photo, usePhotoView } = usePhoto();
  const want = setup.subject ?? "person";
  return { showing: usePhotoView && !!photo, fits: !photo || photo.kind === want, want, have: photo?.kind ?? "person" };
}

type Props = {
  setup: Setup;
  label?: string;
  hud?: boolean;
  onFocus?: (s: Setup) => void;
  /** why this screen needs the 3D scene (lights, framing); the user can still choose their photo */
  sceneReason?: string;
  /** "show my photo anyway", owned by the parent when it needs to know */
  force?: boolean;
  onForce?: () => void;
};

/**
 * The "real photo": either the rendered 3D scene or the user's own photo, both blurred live with the same optics.
 * With onFocus, tapping the user's photo focuses on whatever was tapped.
 */
export default function LiveView({ setup, label, hud = true, onFocus, sceneReason, force: forceProp, onForce }: Props) {
  const { photo, maskVersion, usePhotoView, restoring, source } = usePhoto();
  const { fits, want, have } = usePhotoFits(setup);
  const [forceState, setForceState] = useState(false);
  const force = forceProp ?? forceState;
  const setForce = () => (onForce ? onForce() : setForceState(true));

  if (restoring && !photo && source === "photo") {
    return (
      <figure className="photo">
        <div className="photo-frame photo-loading" aria-busy="true"><span className="small muted">Loading your photo…</span></div>
      </figure>
    );
  }
  if (!usePhotoView || !photo) return <PhotoView setup={setup} label={label} hud={hud} />;
  if ((!fits || sceneReason) && !force) {
    return (
      <>
        <PhotoView setup={setup} label={label} hud={hud} />
        <p className="small muted photo-note">
          {!fits
            ? <>This one is about {SUBJECT_NAME[want]} and your photo shows {SUBJECT_NAME[have]}, so it uses the 3D scene.</>
            : <>This one uses the 3D scene because {sceneReason}.</>}{" "}
          <button type="button" className="linkish" onClick={setForce}>Show my photo anyway</button>
        </p>
      </>
    );
  }
  return (
    <ImageDofView
      image={photo.image}
      mask={photo.mask}
      maskVersion={maskVersion}
      ai={photo.ai}
      model={photo.model}
      setup={setup}
      mode="sim"
      label={label}
      cursor={onFocus ? "crosshair" : undefined}
      onPointer={onFocus ? (phase, u, v) => phase === "down" && onFocus({ ...setup, focusOffset: focusOffsetAt(photo, setup, u, v) }) : undefined}
    />
  );
}
