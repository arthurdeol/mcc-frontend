import { useEffect } from "react";

/** The page before this one or, in a window opened here, the list of songs. */
export const goBack = (navigate) =>
  window.history.state?.idx > 0 ? navigate(-1) : navigate("/");

/** The computer must not turn the screen off during a long prayer. */
export function useKeepAwake() {
  useEffect(() => {
    const keepAwake = () => {
      if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").catch(() => {});
    };
    keepAwake();
    document.addEventListener("visibilitychange", keepAwake);
    return () => document.removeEventListener("visibilitychange", keepAwake);
  }, []);
}
