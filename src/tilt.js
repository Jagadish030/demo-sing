// Phone tilt: the hero leans as you tilt your phone. Can be switched on and off.
// iPhone needs the visitor's permission, which can only be asked for from a tap.

export function createTilt({ onTilt, onReset }) {
  const supported = 'DeviceOrientationEvent' in window;
  const hasPermissionApi = supported && typeof DeviceOrientationEvent.requestPermission === 'function';
  // iPhone/iPad show a system prompt, so tilt waits for the visitor to flip the switch there.
  // Newer Chrome on Android has the same API but grants it silently after any tap.
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const needsPermission = hasPermissionApi && isIOS;
  let base = null;
  let on = false;

  function handle(e) {
    if (e.beta == null) return;
    // calibrate to however the phone was being held when tilt was switched on
    if (!base) base = { beta: e.beta, gamma: e.gamma };
    const x = Math.max(-1, Math.min(1, (e.gamma - base.gamma) / 25));
    const y = Math.max(-1, Math.min(1, (e.beta - base.beta) / 25));
    onTilt(x, y);
  }

  return {
    supported,
    needsPermission,
    get on() { return on; },
    // resolves to true when tilt is running, false if the visitor declined
    async enable() {
      if (!supported) return false;
      if (hasPermissionApi) {
        try {
          if ((await DeviceOrientationEvent.requestPermission()) !== 'granted') return false;
        } catch { return false; }
      }
      base = null;
      window.addEventListener('deviceorientation', handle, { passive: true });
      on = true;
      return true;
    },
    disable() {
      window.removeEventListener('deviceorientation', handle);
      on = false;
      onReset();
    },
  };
}
