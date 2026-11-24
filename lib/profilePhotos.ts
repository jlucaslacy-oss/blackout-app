import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { supabase } from "./supabase";

// The 3 "about you" photos, asked for after someone joins their first event.
// They are regular profile posts
// (no event), so they show on the profile grid, to followers, and on a spark.
export const ABOUT_PHOTOS_REQUIRED = 3;

const BUCKET = "feed-media";

export type AboutPhoto = {
  uri: string;
  // Set once it's uploaded
  postId?: string;
};

// Photos already saved, so a person who left halfway doesn't upload them again
export async function myAboutPhotos(userId: string): Promise<AboutPhoto[]> {
  const { data } = await supabase
    .from("posts")
    .select("id, media_url")
    .eq("user_id", userId)
    .is("peda_id", null)
    .eq("media_type", "photo")
    .eq("moderation_status", "approved")
    .order("created_at", { ascending: true })
    .limit(ABOUT_PHOTOS_REQUIRED);
  return (data ?? []).map((p: any) => ({ uri: p.media_url as string, postId: p.id as string }));
}

const askKey = (userId: string) => `danzo.about_photos.ask.${userId}`;

// Only people who signed up with the shorter onboarding get asked, once
export async function markAboutPhotosToAsk(userId: string) {
  try {
    await AsyncStorage.setItem(askKey(userId), "1");
  } catch {}
}

export async function clearAboutPhotosAsk(userId: string) {
  try {
    await AsyncStorage.removeItem(askKey(userId));
  } catch {}
}

// How many photos to ask for now: 0 until they've joined or created an event
export async function aboutPhotosToAsk(userId: string): Promise<number> {
  try {
    if (!(await AsyncStorage.getItem(askKey(userId)))) return 0;
    const { count, error } = await supabase
      .from("peda_attendees")
      .select("peda_id", { count: "exact", head: true })
      .eq("user_id", userId);
    if (error || !count) return 0;
    const saved = await myAboutPhotos(userId);
    const missing = ABOUT_PHOTOS_REQUIRED - saved.length;
    if (missing <= 0) await clearAboutPhotosAsk(userId);
    return Math.max(missing, 0);
  } catch {
    return 0;
  }
}

export async function uploadAboutPhoto(uri: string): Promise<string> {
  const [{ data: { user } }, { data: { session } }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.getSession(),
  ]);
  if (!user || !session) throw new Error("no_session");

  const compressed = await manipulateAsync(uri, [{ resize: { width: 1080 } }], {
    compress: 0.7,
    format: SaveFormat.JPEG,
  });
  const fileName = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
  const response = await FileSystem.uploadAsync(
    `${supabaseUrl}/storage/v1/object/${BUCKET}/${fileName}`,
    compressed.uri,
    {
      httpMethod: "POST",
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "image/jpeg",
        "x-upsert": "false",
      },
    }
  );
  if (response.status < 200 || response.status >= 300) throw new Error("upload_failed");

  const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(fileName);

  let blurData: string | null = null;
  try {
    const tiny = await manipulateAsync(uri, [{ resize: { width: 32 } }], {
      compress: 0.3,
      format: SaveFormat.JPEG,
    });
    const b64 = await FileSystem.readAsStringAsync(tiny.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    blurData = `data:image/jpeg;base64,${b64}`;
  } catch {}

  const { data, error } = await supabase
    .from("posts")
    .insert({
      user_id: user.id,
      media_url: publicUrl,
      media_type: "photo",
      thumbnail_url: publicUrl,
      blur_data: blurData,
      caption: null,
    })
    .select("id")
    .single();
  if (error || !data) {
    await supabase.storage.from(BUCKET).remove([fileName]);
    throw new Error("post_failed");
  }
  return data.id as string;
}

// Removes the post and its file (the bucket is public)
export async function deleteAboutPhoto(photo: AboutPhoto) {
  if (!photo.postId) return;
  const { error } = await supabase.from("posts").delete().eq("id", photo.postId);
  if (error) throw error;
  const path = photo.uri.split(`/object/public/${BUCKET}/`)[1]?.split("?")[0];
  if (path) await supabase.storage.from(BUCKET).remove([decodeURIComponent(path)]);
}
