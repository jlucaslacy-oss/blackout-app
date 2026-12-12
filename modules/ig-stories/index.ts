import { requireOptionalNativeModule } from "expo-modules-core";

type IgStoriesNative = {
  isAvailable(): Promise<boolean>;
  share(fileUri: string, appId: string, link: string): Promise<boolean>;
  copyText(text: string): void;
};

// Optional: older dev builds without the module just fall back to the share sheet
const native = requireOptionalNativeModule<IgStoriesNative>("IgStories");

export async function instagramStoriesAvailable(): Promise<boolean> {
  try {
    return native ? await native.isAvailable() : false;
  } catch {
    return false;
  }
}

export async function shareToInstagramStories(fileUri: string, appId: string, link: string): Promise<boolean> {
  try {
    return native ? await native.share(fileUri, appId, link) : false;
  } catch {
    return false;
  }
}

export function copyText(text: string) {
  try {
    native?.copyText(text);
  } catch {}
}
