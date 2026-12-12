import { useSyncExternalStore } from "react";

const getDevicePixelRatio = () => window.devicePixelRatio;

function subscribe(onChange: () => void) {
  let resolution = window.matchMedia(`(resolution: ${getDevicePixelRatio()}dppx)`);

  function update() {
    resolution.removeEventListener("change", update);
    resolution = window.matchMedia(`(resolution: ${getDevicePixelRatio()}dppx)`);
    resolution.addEventListener("change", update);
    onChange();
  }

  resolution.addEventListener("change", update);
  return () => resolution.removeEventListener("change", update);
}

export function useDevicePixelRatio() {
  return useSyncExternalStore(subscribe, getDevicePixelRatio);
}
