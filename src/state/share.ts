import { DEFAULT_SETUP, type Setup } from "../engine/optics";

export function encodeSetup(s: Setup): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(s)))).replace(/=+$/, "");
}

export function decodeSetup(v: string | null): Setup | null {
  if (!v) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(escape(atob(v)))) as Partial<Setup>;
    if (typeof parsed !== "object" || parsed === null) return null;
    const s = { ...DEFAULT_SETUP, ...parsed };
    const nums: (keyof Setup)[] = ["focal", "N", "distance", "focusOffset", "bgDistance", "cameraHeight", "blades", "virtualN"];
    return nums.every((k) => typeof s[k] === "number" && isFinite(s[k] as number)) ? s : null;
  } catch {
    return null;
  }
}
