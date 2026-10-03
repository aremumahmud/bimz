import "server-only";
import { createAdminClient } from "./admin";

export const UPLOAD_BUCKET = "bimz-uploads";

// The bucket is PRIVATE. Stored values are storage paths; callers mint short-lived
// signed URLs only when a file genuinely needs to be shown (staff view, preview).
export async function signUploadPath(path: string, expiresInSeconds = 60 * 30): Promise<string | null> {
  if (!path) return null;
  const db = createAdminClient();
  const { data, error } = await db.storage.from(UPLOAD_BUCKET).createSignedUrl(path, expiresInSeconds);
  if (error || !data) return null;
  return data.signedUrl;
}

export async function signUploadPaths(paths: string[], expiresInSeconds = 60 * 30): Promise<string[]> {
  const out: string[] = [];
  for (const p of paths) {
    const url = await signUploadPath(p, expiresInSeconds);
    if (url) out.push(url);
  }
  return out;
}
