import { useCallback, useState } from "react";
import type { ImageLoadEventData } from "expo-image";

// Post photos in lists keep their own shape instead of a square crop, within
// Instagram's limits: from 4:5 (portrait) to 1.91:1 (landscape). A taller photo
// (e.g. a 3:4 phone shot) is shown 4:5 with a small trim top and bottom.
const MIN = 4 / 5;
const MAX = 1.91;

export function usePhotoRatio(initial = MIN) {
  const [ratio, setRatio] = useState(initial);
  const onLoad = useCallback((e: ImageLoadEventData) => {
    const { width, height } = e.source ?? {};
    if (width && height) setRatio(Math.min(MAX, Math.max(MIN, width / height)));
  }, []);
  return { ratio, onLoad };
}
