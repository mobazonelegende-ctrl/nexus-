import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export const GENDER_OPTIONS = ["Femme", "Homme", "Non binaire", "Préfère ne pas préciser"] as const;
export type Gender = (typeof GENDER_OPTIONS)[number];

export type HighlightItem = {
  id: string;
  url: string;
  type: "image" | "video";
  createdAt: string;
};

export type Highlight = {
  id: string;
  title: string;
  coverId: string;
  items: HighlightItem[];
  createdAt: string;
};

export type PersonalProfile = {
  username: string;
  displayName: string;
  photoUri: string;
  website: string;
  website2: string;
  website3: string;
  bio: string;
  gender: Gender;
  highlights: Highlight[];
};

const STORAGE_KEY = "nexus-personal-profile-v1";

export const DEFAULT_PERSONAL_PROFILE: PersonalProfile = {
  username: "zevra_jewellery_",
  displayName: "Zevra",
  photoUri: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80",
  website: "zevrajewelleryofficial-bxzexfls9-aarons-projects-b963fd45.vercel.app",
  website2: "",
  website3: "",
  bio: "",
  gender: "Préfère ne pas préciser",
  highlights: [],
};

function parseHighlights(value: unknown): Highlight[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry): Highlight[] => {
    if (!entry || typeof entry !== "object") return [];
    const item = entry as Record<string, unknown>;
    if (
      typeof item.id !== "string"
      || typeof item.title !== "string"
      || typeof item.coverId !== "string"
      || typeof item.createdAt !== "string"
      || !Array.isArray(item.items)
    ) return [];
    const items = item.items.filter((media): media is HighlightItem =>
      Boolean(media)
      && typeof media === "object"
      && typeof (media as HighlightItem).id === "string"
      && typeof (media as HighlightItem).url === "string"
      && (
        (media as HighlightItem).url.startsWith("https://")
        || (
          (media as HighlightItem).type === "image"
          && (media as HighlightItem).url.startsWith("data:image/")
        )
      )
      && ((media as HighlightItem).type === "image" || (media as HighlightItem).type === "video")
      && typeof (media as HighlightItem).createdAt === "string",
    );
    if (!items.length || !items.some((media) => media.id === item.coverId)) return [];
    return [{
      id: item.id,
      title: item.title,
      coverId: item.coverId,
      items,
      createdAt: item.createdAt,
    }];
  });
}

function parseProfile(value: string): PersonalProfile {
  const parsed: unknown = JSON.parse(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Les paramètres du profil personnel sont invalides.");
  }
  const stored = parsed as Record<string, unknown>;
  const gender = GENDER_OPTIONS.find((option) => option === stored.gender)
    ?? DEFAULT_PERSONAL_PROFILE.gender;
  return {
    username: typeof stored.username === "string" ? stored.username : DEFAULT_PERSONAL_PROFILE.username,
    displayName: typeof stored.displayName === "string" ? stored.displayName : DEFAULT_PERSONAL_PROFILE.displayName,
    photoUri: typeof stored.photoUri === "string" && !stored.photoUri.startsWith("blob:")
      ? stored.photoUri
      : DEFAULT_PERSONAL_PROFILE.photoUri,
    website: typeof stored.website === "string" ? stored.website : DEFAULT_PERSONAL_PROFILE.website,
    website2: typeof stored.website2 === "string" ? stored.website2 : "",
    website3: typeof stored.website3 === "string" ? stored.website3 : "",
    bio: typeof stored.bio === "string" ? stored.bio : DEFAULT_PERSONAL_PROFILE.bio,
    gender,
    highlights: parseHighlights(stored.highlights),
  };
}

type PersonalProfileContextValue = {
  profile: PersonalProfile;
  updateProfile: (profile: PersonalProfile) => void;
  updateHighlights: (highlights: Highlight[]) => void;
  loaded: boolean;
  storageError: string | null;
};

const PersonalProfileContext = createContext<PersonalProfileContextValue | null>(null);

export function PersonalProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState(DEFAULT_PERSONAL_PROFILE);
  const [loaded, setLoaded] = useState(false);
  const [canPersist, setCanPersist] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (!active) return;
        if (stored) setProfile(parseProfile(stored));
        setCanPersist(true);
      })
      .catch((error: unknown) => {
        if (active) {
          setStorageError(error instanceof Error ? error.message : "Impossible de charger le profil personnel.");
        }
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!canPersist) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(profile))
      .then(() => setStorageError(null))
      .catch((error: unknown) => {
        setStorageError(error instanceof Error ? error.message : "Impossible d’enregistrer le profil personnel.");
      });
  }, [canPersist, profile]);

  const updateProfile = useCallback((nextProfile: PersonalProfile) => {
    setCanPersist(true);
    setProfile(nextProfile);
  }, []);

  const updateHighlights = useCallback((highlights: Highlight[]) => {
    setCanPersist(true);
    setProfile((current) => ({ ...current, highlights }));
  }, []);

  return (
    <PersonalProfileContext.Provider value={{ profile, updateProfile, updateHighlights, loaded, storageError }}>
      {children}
    </PersonalProfileContext.Provider>
  );
}

export function usePersonalProfile() {
  const context = useContext(PersonalProfileContext);
  if (!context) throw new Error("usePersonalProfile doit être utilisé dans PersonalProfileProvider.");
  return context;
}

export function getWebsiteUrl(website: string) {
  const value = website.trim();
  if (!value) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return url.protocol === "https:" && url.hostname ? url.toString() : null;
  } catch {
    return null;
  }
}
