import { Platform } from "react-native";
import { File } from "expo-file-system";
import { apiRequest } from "./api";

type UploadSignature = {
  uploadUrl: string;
  mediaUrl: string;
  contentType: string;
};

const MAX_MEDIA_SIZE_BYTES = 50 * 1024 * 1024;

export async function uploadMedia(uri: string, kind: "image" | "video", token: string): Promise<string> {
  if (uri.startsWith("https://")) return uri;

  const file: Blob = Platform.OS === "web"
    ? await fetch(uri).then(async (response) => {
      if (!response.ok) throw new Error("Impossible de lire le média sélectionné.");
      return response.blob();
    })
    : new File(uri);
  if (file.size <= 0 || file.size > MAX_MEDIA_SIZE_BYTES) {
    throw new Error("Le fichier doit faire entre 1 octet et 50 Mo pour être téléversé.");
  }
  const fileName = uri.split(/[/?#]/).filter(Boolean).pop() || "nexus-upload";
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  const extensionTypes: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    mp4: "video/mp4",
    mov: "video/quicktime",
    webm: "video/webm",
  };
  const supportedTypes = kind === "image"
    ? new Set(["image/jpeg", "image/png", "image/webp"])
    : new Set(["video/mp4", "video/quicktime", "video/webm"]);
  const contentType = supportedTypes.has(file.type) ? file.type : extensionTypes[extension];
  if (!contentType || !supportedTypes.has(contentType)) {
    throw new Error(`Format de ${kind === "image" ? "photo" : "vidéo"} non pris en charge.`);
  }
  const signed = await apiRequest<UploadSignature>("/api/media/sign", token, {
    method: "POST",
    body: JSON.stringify({ kind, contentType, size: file.size }),
  });
  const response = await fetch(signed.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": signed.contentType },
    body: file,
  });
  if (!response.ok) {
    throw new Error(`Échec du téléversement vers R2 (${response.status}).`);
  }
  const uploadedUrl = new URL(signed.mediaUrl);
  if (uploadedUrl.protocol !== "https:") {
    throw new Error("R2 a renvoyé une URL de média non sécurisée.");
  }
  return uploadedUrl.toString();
}
