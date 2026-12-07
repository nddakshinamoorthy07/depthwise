import type * as THREE from "three";

/**
 * renderer.dispose() frees textures and shaders but keeps the WebGL context alive, and browsers only allow
 * about 16 at once (then they drop the oldest, which can blank a live view). Release the context once the
 * canvas has really left the page. The check waits a tick so React's development double-mount, which reuses
 * the same canvas, keeps a working context.
 */
export function releaseContext(renderer: THREE.WebGLRenderer) {
  const canvas = renderer.domElement;
  window.setTimeout(() => {
    if (!canvas.isConnected) renderer.forceContextLoss();
  }, 0);
}
