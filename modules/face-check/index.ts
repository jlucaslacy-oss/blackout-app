import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo-modules-core";

type Face = { w: number; h: number; confidence: number };
type FaceCheckNative = { faces(uri: string): Promise<Face[]> };

// iPhone only (Apple Vision). Android and builds without the module skip it.
const native = Platform.OS === "ios" ? requireOptionalNativeModule<FaceCheckNative>("FaceCheck") : null;

// Small enough for a full-body photo, big enough to drop a face lost in a crowd
// or a poster in the background
const MIN_FACE = 0.045;

// "yes": a face is clearly there. "no": no face (or only tiny ones).
// "unknown": couldn't check, so the photo is allowed.
export async function showsFace(uri: string): Promise<"yes" | "no" | "unknown"> {
  if (!native) return "unknown";
  try {
    const faces = await native.faces(uri);
    return faces.some((f) => Math.max(f.w, f.h) >= MIN_FACE && f.confidence >= 0.5) ? "yes" : "no";
  } catch {
    return "unknown";
  }
}
