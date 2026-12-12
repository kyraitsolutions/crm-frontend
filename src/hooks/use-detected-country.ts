import { useEffect, useState } from "react";

import { detectCountry } from "@/utils/detect-country";

/** `country` starts as `fallback` and switches once detection finishes (`detected: true`). */
export const useDetectedCountry = (fallback = "IN") => {
  const [state, setState] = useState({ country: fallback, detected: false });
  useEffect(() => {
    let cancelled = false;
    void detectCountry(fallback).then((country) => !cancelled && setState({ country, detected: true }));
    return () => {
      cancelled = true;
    };
  }, [fallback]);
  return state;
};
