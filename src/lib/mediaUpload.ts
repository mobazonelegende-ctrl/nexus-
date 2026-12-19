import { Platform } from "react-native";
import { File } from "expo-file-system";
import { apiRequest } from "./api";

type UploadSignature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  publicId: string;
  allowedFormats: string;
  signature: string;
  resourceType: "image" | "video";
  uploadUrl: string;
};

export async function uploadMedia(uri: string, kind: "image" | "video", token: string): Promise<string> {
  if (uri.startsWith("https://")) return uri;

  const file: Blob = Platform.OS === "web"
    ? await fetch(uri).then(async (response) => {
      if (!response.ok) throw new Error("Impossible de lire le média sélectionné.");
      return response.blob();
    })
    : new File(uri);
  if (file.size > 50 * 1024 * 1024) {
    throw new Error("Le fichier doit faire moins de 50 Mo pour être téléversé.");
  }
  const signed = await apiRequest<UploadSignature>("/api/media/sign", token, {
    method: "POST",
    body: JSON.stringify({ kind }),
  });
  const fileName = uri.split(/[/?#]/).filter(Boolean).pop() || "nexus-upload";
  const form = new FormData();
  form.append("file", file, fileName);
  form.append("api_key", signed.apiKey);
  form.append("timestamp", String(signed.timestamp));
  form.append("folder", signed.folder);
  form.append("public_id", signed.publicId);
  form.append("allowed_formats", signed.allowedFormats);
  form.append("signature", signed.signature);

  const response = await fetch(signed.uploadUrl, { method: "POST", body: form });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = result && typeof result === "object"
      && "error" in result && result.error && typeof result.error === "object"
      && "message" in result.error && typeof result.error.message === "string"
      ? result.error.message
      : `Échec du téléversement média (${response.status}).`;
    throw new Error(message);
  }
  if (!result || typeof result !== "object" || !("secure_url" in result) || typeof result.secure_url !== "string") {
    throw new Error("Cloudinary a renvoyé une réponse de média invalide.");
  }
  const uploadedUrl = new URL(result.secure_url);
  if (
    uploadedUrl.protocol !== "https:"
    || uploadedUrl.hostname !== "res.cloudinary.com"
    || !uploadedUrl.pathname.startsWith(`/${signed.cloudName}/`)
  ) {
    throw new Error("Cloudinary a renvoyé une URL de média non sécurisée ou inattendue.");
  }
  return uploadedUrl.toString();
}
