import type { Job } from "./types.js";

const SKIP_KEYS = new Set([
  "last_frame_url", "watermark_url", "draft_cache", "status_url", "response_url",
  "cancel_url", "callback_url", "mp3_url", "wav_url", "poster", "thumbnail", "thumbnail_url",
]);
const URL_KEYS = new Set(["url", "sample", "video_url", "image_url", "uri", "fileuri", "video", "image", "output", "download_url", "signed_url"]);
const B64_KEYS = new Set(["b64_json", "bytesbase64encoded", "base64", "b64"]);
const IMAGE_EXT = /\.(png|jpe?g|webp|gif)(\?|$)/i;
const VIDEO_EXT = /\.(mp4|mov|webm)(\?|$)/i;

export function extractComfyMedia(data: unknown, kind: "image" | "video"): string[] {
  const found: { value: string; mime?: string }[] = [];
  const seen = new Set<string>();
  const add = (value: string, mime?: string) => {
    const key = value.length > 128 ? value.slice(0, 64) + value.length : value;
    if (!seen.has(key)) { seen.add(key); found.push({ value, mime }); }
  };
  const visit = (node: unknown, parentKey = "", parent: Record<string, unknown> | null = null): void => {
    if (node == null) return;
    if (typeof node === "string") {
      const key = parentKey.toLowerCase();
      if (SKIP_KEYS.has(key)) return;
      const mime = typeof parent?.mimeType === "string" ? parent.mimeType : typeof parent?.mime_type === "string" ? parent.mime_type : undefined;
      if (/^https?:\/\//i.test(node) && (URL_KEYS.has(key) || IMAGE_EXT.test(node) || VIDEO_EXT.test(node))) add(node, mime);
      else if (node.startsWith("data:") && node.includes(";base64,")) add(node, node.slice(5, node.indexOf(";base64,")));
      else if ((B64_KEYS.has(key) || (key === "data" && mime)) && node.length > 200) add("data:" + (mime ?? "application/octet-stream") + ";base64," + node, mime);
      return;
    }
    if (Array.isArray(node)) { for (const item of node) visit(item, parentKey, parent); return; }
    if (typeof node === "object") {
      const obj = node as Record<string, unknown>;
      if (obj.thought === true) return;
      for (const [key, value] of Object.entries(obj)) visit(value, key, obj);
    }
  };
  visit(data);
  const matching = found.filter((item) => {
    const mime = item.mime ?? (VIDEO_EXT.test(item.value) ? "video/" : IMAGE_EXT.test(item.value) ? "image/" : item.value.startsWith("data:") ? item.value.slice(5, item.value.indexOf(";")) : "");
    return !mime || mime.startsWith(kind + "/");
  });
  return (matching.length ? matching : found).map((item) => item.value);
}

export function comfyFailure(data: unknown): string | undefined {
  if (!data || typeof data !== "object") return undefined;
  const d = data as Record<string, any>;
  const candidates = [
    d.error?.message, d.task?.error?.message, d.data?.task_status_msg,
    d.message && d.code && d.code !== 0 ? d.message : undefined,
    d.promptFeedback?.blockReasonMessage, d.promptFeedback?.blockReason,
    d.block_reason, typeof d.status === "string" && /moderated/i.test(d.status) ? d.status : undefined,
  ];
  return candidates.find((value) => typeof value === "string" && value.length > 0);
}
