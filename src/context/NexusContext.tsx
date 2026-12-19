import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LoadingScreen } from "../components/LoadingScreen";
import { apiRequest, isApiConfigured, type ApiAccount } from "../lib/api";
import { uploadMedia } from "../lib/mediaUpload";
import { getSession, removeSession, setSession } from "../lib/sessionStorage";

export const RANKS = ["Mythique", "Légende", "Épique", "Maître", "Grand Maître"] as const;
export const ROLES = ["Jungle", "Gold Lane", "Mid Lane", "EXP Lane", "Roam"] as const;

export type Rank = (typeof RANKS)[number];
export type Role = (typeof ROLES)[number];
export type PostKind = "Moment" | "Vidéo" | "Build";
export type MediaKind = "image" | "video";

export type Player = {
  id: string;
  username: string;
  rank: Rank;
  role: Role;
  winRate: number;
  weeklyScore?: number;
  online: boolean;
  avatar: string;
  status: string;
};

export type Post = {
  id: string;
  author: Player;
  kind: PostKind;
  caption: string;
  role: Role;
  rank: Rank;
  recommendations: number;
  likes: number;
  reposts: number;
  mediaUri?: string;
  mediaKind?: MediaKind;
  hero?: string;
  buildItems?: string;
  createdAt: string;
  createdAtEpoch?: number;
  repostOfPostId?: string;
  repostedBy?: string;
};

export type Story = {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  mediaUri: string;
  createdAt: number;
  expiresAt: number;
};

export type PostComment = {
  id: string;
  author: string;
  text: string;
  createdAt: number;
};

const avatar = (photo: string) =>
  `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=240&q=80`;

export const PLAYERS: Player[] = [
  {
    id: "mira.jungle",
    username: "mira.jungle",
    rank: "Mythique",
    role: "Jungle",
    winRate: 68,
    online: true,
    avatar: avatar("photo-1524504388940-b1c1722653e1"),
    status: "Disponible pour duo",
  },
  {
    id: "ace.lane",
    username: "ace.lane",
    rank: "Légende",
    role: "Gold Lane",
    winRate: 64,
    online: true,
    avatar: avatar("photo-1500648767791-00dcc994a43e"),
    status: "Cherche une équipe",
  },
  {
    id: "sora.mid",
    username: "sora.mid",
    rank: "Épique",
    role: "Mid Lane",
    winRate: 59,
    online: false,
    avatar: avatar("photo-1531123897727-8f129e1688ce"),
    status: "Disponible ce soir",
  },
  {
    id: "kai.roam",
    username: "kai.roam",
    rank: "Mythique",
    role: "Roam",
    winRate: 71,
    online: true,
    avatar: avatar("photo-1506794778202-cad84cf45f1d"),
    status: "En recherche de cinq",
  },
  {
    id: "nova.exp",
    username: "nova.exp",
    rank: "Maître",
    role: "EXP Lane",
    winRate: 56,
    online: false,
    avatar: avatar("photo-1529139574466-a303027c1d8b"),
    status: "Joue le week-end",
  },
];

const mira = PLAYERS[0];
const ace = PLAYERS[1];

const initialPosts: Post[] = [
  {
    id: "demo-build-1",
    author: mira,
    kind: "Build",
    caption: "Route buff → Lithowanderer → Turtle. Mon setup pour prendre l’avantage tôt.",
    rank: "Mythique",
    role: "Jungle",
    recommendations: 1284,
    likes: 1284,
    reposts: 26,
    mediaUri: "https://images.unsplash.com/photo-1593305841991-05c297ba4575?auto=format&fit=crop&w=1200&q=85",
    mediaKind: "image",
    hero: "Jungle · montée rapide",
    buildItems: "Châtiment · Mobilité · Défense",
    createdAt: "8 min",
  },
  {
    id: "demo-moment-1",
    author: ace,
    kind: "Moment",
    caption: "Petit rappel : la vision et la rotation gagnent plus de games que les kills.",
    rank: "Légende",
    role: "Gold Lane",
    recommendations: 936,
    likes: 936,
    reposts: 14,
    mediaUri: "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=85",
    mediaKind: "image",
    createdAt: "24 min",
  },
];

type CreatePost = Omit<Post, "id" | "author" | "recommendations" | "likes" | "reposts" | "createdAt">;

type PersistedState = {
  posts: Post[];
  followedPlayerIds: string[];
  recommendedPostIds: string[];
  likedPostIds: string[];
  savedPostIds: string[];
  repostedPostIds: string[];
  blockedPlayerIds: string[];
  stories: Story[];
  viewedStoryIds: string[];
  commentsByPost: Record<string, PostComment[]>;
  reports: { playerId: string; reason: string; createdAt: number }[];
};

type NexusContextValue = {
  posts: Post[];
  players: Player[];
  followedPlayers: Set<string>;
  recommendedPosts: Set<string>;
  likedPosts: Set<string>;
  savedPosts: Set<string>;
  repostedPosts: Set<string>;
  blockedPlayers: Set<string>;
  stories: Story[];
  viewedStories: Set<string>;
  commentsByPost: Record<string, PostComment[]>;
  reportCount: number;
  storageError: string | null;
  apiConfigured: boolean;
  sessionToken: string | null;
  account: ApiAccount | null;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, rank: Rank, role: Role) => Promise<void>;
  logout: () => Promise<void>;
  addPost: (post: CreatePost) => Promise<void>;
  addStory: (mediaUri: string) => Promise<void>;
  markStoryViewed: (storyId: string) => void;
  toggleRecommendation: (postId: string) => void;
  toggleLike: (postId: string) => void;
  toggleSave: (postId: string) => void;
  toggleRepost: (postId: string) => void;
  addComment: (postId: string, text: string) => void;
  toggleFollow: (playerId: string) => void;
  blockPlayer: (playerId: string) => void;
  unblockPlayer: (playerId: string) => void;
  reportPlayer: (playerId: string, reason: string) => void;
};

const STORAGE_KEY = "nexus-local-state-v2";
const SESSION_KEY = "nexus-session-v1";
const STORY_LIFETIME = 24 * 60 * 60 * 1000;

function createInitialState(): PersistedState {
  const now = Date.now();
  return {
    posts: initialPosts,
    followedPlayerIds: [],
    recommendedPostIds: [],
    likedPostIds: [],
    savedPostIds: [],
    repostedPostIds: [],
    blockedPlayerIds: [],
    stories: PLAYERS.map((player, index) => ({
      id: `demo-story-${player.id}`,
      authorId: player.id,
      authorName: player.username,
      authorAvatar: player.avatar,
      mediaUri: player.avatar,
      createdAt: now - index * 60_000,
      expiresAt: now + STORY_LIFETIME,
    })),
    viewedStoryIds: [],
    commentsByPost: {},
    reports: [],
  };
}

const NexusContext = createContext<NexusContextValue | null>(null);

export function NexusProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(createInitialState);
  const [loaded, setLoaded] = useState(false);
  const [canPersist, setCanPersist] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [account, setAccount] = useState<ApiAccount | null>(null);
  const [remotePosts, setRemotePosts] = useState<Post[]>([]);
  const [remotePlayers, setRemotePlayers] = useState<Player[]>([]);
  const [remoteStories, setRemoteStories] = useState<Story[]>([]);
  const [remoteFollowedIds, setRemoteFollowedIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      AsyncStorage.getItem(STORAGE_KEY),
      getSession(SESSION_KEY),
    ])
      .then(async ([stored, savedSession]) => {
        if (!active) return;
        if (stored) {
          const parsed: unknown = JSON.parse(stored);
          if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as PersistedState).posts)) {
            throw new Error("Les données locales NEXUS sont invalides.");
          }
          setState(parsed as PersistedState);
        }
        setCanPersist(true);
        if (savedSession) {
          const parsedSession: unknown = JSON.parse(savedSession);
          if (!parsedSession || typeof parsedSession !== "object"
            || !("token" in parsedSession) || typeof parsedSession.token !== "string"
            || !("user" in parsedSession)) {
            throw new Error("La session enregistrée est invalide.");
          }
          const session = parsedSession as { token: string; user: ApiAccount };
          await apiRequest<{ user: ApiAccount }>("/api/me", session.token);
          if (!active) return;
          setSessionToken(session.token);
          setAccount(session.user);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setStorageError(error instanceof Error ? error.message : "Impossible de charger les données locales.");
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
    if (!sessionToken) {
      setRemotePosts([]);
      setRemotePlayers([]);
      setRemoteStories([]);
      setRemoteFollowedIds([]);
      return;
    }

    let active = true;
    type RemotePost = {
      id: string;
      author_id: string;
      username: string;
      author_rank: Rank;
      author_role: Role;
      author_win_rate: number;
      rank: Rank;
      role: Role;
      avatar_url: string | null;
      kind: PostKind;
      caption: string;
      media_url: string | null;
      media_kind: MediaKind | null;
      hero: string | null;
      build_items: string | null;
      created_at: string;
      original_id: string;
      reposted_by_username: string | null;
      likes: number;
      reposts: number;
      liked: boolean;
      saved: boolean;
      reposted: boolean;
      comments: PostComment[];
    };
    type RemotePlayer = {
      id: string;
      username: string;
      rank: Rank;
      role: Role;
      avatar_url: string | null;
      status: string;
      online: boolean;
      win_rate: number;
      weekly_score: number;
      followed: boolean;
    };
    type RemoteStory = {
      id: string;
      author_id: string;
      author_name: string;
      author_avatar: string | null;
      media_url: string;
      created_at: string;
      expires_at: string;
    };
    type RemoteBlock = {
      id: string;
      username: string;
      rank: Rank;
      role: Role;
      avatar_url: string | null;
      status: string;
    };

    Promise.all([
      apiRequest<{ posts: RemotePost[] }>("/api/feed", sessionToken),
      apiRequest<{ players: RemotePlayer[] }>("/api/players", sessionToken),
      apiRequest<{ stories: RemoteStory[] }>("/api/stories", sessionToken),
      apiRequest<{ blocks: RemoteBlock[] }>("/api/blocks", sessionToken),
    ]).then(([feed, playerList, storyList, blockList]) => {
      if (!active) return;
      const postRows = feed.posts.map((row): Post => ({
        id: row.id,
        repostOfPostId: row.original_id === row.id ? undefined : row.original_id,
        repostedBy: row.reposted_by_username === account?.username ? "Vous" : row.reposted_by_username ?? undefined,
        author: {
          id: row.author_id,
          username: row.username,
          rank: row.author_rank,
          role: row.author_role,
          winRate: row.author_win_rate,
          online: true,
          avatar: row.avatar_url ?? avatar("photo-1524504388940-b1c1722653e1"),
          status: "",
        },
        kind: row.kind,
        caption: row.caption,
        rank: row.rank,
        role: row.role,
        recommendations: 0,
        likes: row.likes,
        reposts: row.reposts,
        mediaUri: row.media_url ?? undefined,
        mediaKind: row.media_kind ?? undefined,
        hero: row.hero ?? undefined,
        buildItems: row.build_items ?? undefined,
        createdAt: new Date(row.created_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }),
        createdAtEpoch: new Date(row.created_at).getTime(),
      }));
      setRemotePosts(postRows);
      setState((current) => ({
        ...current,
        likedPostIds: feed.posts.filter((post) => post.liked).map((post) => post.id),
        savedPostIds: feed.posts.filter((post) => post.saved).map((post) => post.id),
        repostedPostIds: feed.posts.filter((post) => post.reposted).map((post) => post.id),
        commentsByPost: {
          ...current.commentsByPost,
          ...Object.fromEntries(feed.posts.map((post) => [post.id, post.comments])),
        },
      }));
      setRemotePlayers([
        ...playerList.players.map((row) => ({
          id: row.id,
          username: row.username,
          rank: row.rank,
          role: row.role,
          avatar: row.avatar_url ?? avatar("photo-1524504388940-b1c1722653e1"),
          status: row.status,
          online: row.online,
          winRate: row.win_rate,
          weeklyScore: row.weekly_score,
        })),
        ...blockList.blocks.map((row) => ({
          id: row.id,
          username: row.username,
          rank: row.rank,
          role: row.role,
          avatar: row.avatar_url ?? avatar("photo-1524504388940-b1c1722653e1"),
          status: row.status,
          online: false,
          winRate: 0,
          weeklyScore: 0,
        })),
      ]);
      setRemoteFollowedIds(playerList.players.filter((player) => player.followed).map((player) => player.id));
      setRemoteStories(storyList.stories.map((row) => ({
        id: row.id,
        authorId: row.author_id,
        authorName: row.author_name,
        authorAvatar: row.author_avatar ?? avatar("photo-1524504388940-b1c1722653e1"),
        mediaUri: row.media_url,
        createdAt: new Date(row.created_at).getTime(),
        expiresAt: new Date(row.expires_at).getTime(),
      })));
      setState((current) => ({ ...current, blockedPlayerIds: blockList.blocks.map((block) => block.id) }));
      setStorageError(null);
    }).catch((error: unknown) => {
      if (active) setStorageError(error instanceof Error ? error.message : "Impossible de charger les données Neon.");
    });

    return () => {
      active = false;
    };
  }, [sessionToken]);

  useEffect(() => {
    if (!sessionToken) return;
    const timer = setInterval(() => {
      apiRequest("/api/me/ping", sessionToken, { method: "POST" })
        .catch((error: unknown) => setStorageError(error instanceof Error ? error.message : "Connexion au serveur interrompue."));
    }, 120_000);
    return () => clearInterval(timer);
  }, [sessionToken]);

  const login = useCallback(async (username: string, password: string) => {
    const result = await apiRequest<{ token: string; user: ApiAccount }>("/api/auth/login", null, {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    await setSession(SESSION_KEY, JSON.stringify(result));
    setAccount(result.user);
    setSessionToken(result.token);
  }, []);

  const register = useCallback(async (username: string, password: string, rank: Rank, role: Role) => {
    const result = await apiRequest<{ token: string; user: ApiAccount }>("/api/auth/register", null, {
      method: "POST",
      body: JSON.stringify({ username, password, rank, role }),
    });
    await setSession(SESSION_KEY, JSON.stringify(result));
    setAccount(result.user);
    setSessionToken(result.token);
  }, []);

  const logout = useCallback(async () => {
    let remoteError: string | null = null;
    if (sessionToken) {
      try {
        await apiRequest("/api/auth/logout", sessionToken, { method: "POST" });
      } catch (error) {
        remoteError = error instanceof Error ? error.message : "Impossible de fermer la session Neon.";
      }
    }
    await removeSession(SESSION_KEY);
    setAccount(null);
    setSessionToken(null);
    if (remoteError) setStorageError(`Session fermée sur cet appareil, mais le serveur n’a pas confirmé la déconnexion : ${remoteError}`);
  }, [sessionToken]);

  useEffect(() => {
    if (!loaded || !canPersist) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      .then(() => setStorageError(null))
      .catch((error: unknown) => {
        setStorageError(error instanceof Error ? error.message : "Impossible d’enregistrer les données locales.");
      });
  }, [state, loaded, canPersist]);

  const followedPlayers = useMemo(() => new Set(state.followedPlayerIds), [state.followedPlayerIds]);
  const recommendedPosts = useMemo(() => new Set(state.recommendedPostIds), [state.recommendedPostIds]);
  const likedPosts = useMemo(() => new Set(state.likedPostIds), [state.likedPostIds]);
  const savedPosts = useMemo(() => new Set(state.savedPostIds), [state.savedPostIds]);
  const repostedPosts = useMemo(() => new Set(state.repostedPostIds), [state.repostedPostIds]);
  const blockedPlayers = useMemo(() => new Set(state.blockedPlayerIds), [state.blockedPlayerIds]);
  const viewedStories = useMemo(() => new Set(state.viewedStoryIds), [state.viewedStoryIds]);
  const players = sessionToken ? remotePlayers : PLAYERS;
  const visiblePosts = sessionToken ? remotePosts : state.posts;
  const visibleStories = sessionToken
    ? remoteStories
    : state.stories.filter((story) => story.expiresAt > Date.now());

  useEffect(() => {
    if (!sessionToken) return;
    setState((current) => ({
      ...current,
      followedPlayerIds: remoteFollowedIds,
    }));
  }, [sessionToken, remoteFollowedIds]);

  const addPost = useCallback(async (post: CreatePost) => {
    if (sessionToken) {
      const mediaUrl = post.mediaUri && post.mediaKind
        ? await uploadMedia(post.mediaUri, post.mediaKind, sessionToken)
        : post.mediaUri;
      const result = await apiRequest<{ post: { id: string; created_at: string } }>("/api/posts", sessionToken, {
        method: "POST",
        body: JSON.stringify({
          kind: post.kind,
          caption: post.caption,
          rank: post.rank,
          role: post.role,
          mediaUrl,
          mediaKind: post.mediaKind,
          hero: post.hero,
          buildItems: post.buildItems,
        }),
      });
      if (!account) throw new Error("Profil de compte indisponible.");
      const remotePost: Post = {
        ...post,
        id: result.post.id,
        author: {
          ...PLAYERS[0],
          id: account.id,
          username: account.username,
          rank: post.rank,
          role: post.role,
          avatar: account.avatar ?? avatar("photo-1534528741775-53994a69daeb"),
        },
        recommendations: 0,
        likes: 0,
        reposts: 0,
        createdAt: new Date(result.post.created_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }),
        createdAtEpoch: new Date(result.post.created_at).getTime(),
      };
      setRemotePosts((current) => [remotePost, ...current]);
      return;
    }
    const createdAtEpoch = Date.now();
    setState((current) => ({
      ...current,
      posts: [{
        ...post,
        id: `${createdAtEpoch}-${Math.random().toString(36).slice(2, 8)}`,
        author: {
          ...PLAYERS[0],
          id: "alex.morgan",
          username: "alex.morgan",
          rank: post.rank,
          role: post.role,
          avatar: avatar("photo-1534528741775-53994a69daeb"),
        },
        recommendations: 0,
        likes: 0,
        reposts: 0,
        createdAt: "à l’instant",
        createdAtEpoch,
      }, ...current.posts],
    }));
  }, [sessionToken, account]);

  const addStory = useCallback(async (mediaUri: string) => {
    if (sessionToken) {
      const mediaUrl = await uploadMedia(mediaUri, "image", sessionToken);
      const result = await apiRequest<{ story: { id: string; author_id: string; media_url: string; created_at: string; expires_at: string } }>("/api/stories", sessionToken, {
        method: "POST",
        body: JSON.stringify({ mediaUrl }),
      });
      setRemoteStories((current) => [{
        id: result.story.id,
        authorId: result.story.author_id,
        authorName: account?.username ?? "Vous",
        authorAvatar: account?.avatar ?? avatar("photo-1534528741775-53994a69daeb"),
        mediaUri: result.story.media_url,
        createdAt: new Date(result.story.created_at).getTime(),
        expiresAt: new Date(result.story.expires_at).getTime(),
      }, ...current]);
      return;
    }
    const now = Date.now();
    setState((current) => ({
      ...current,
      stories: [{
        id: `story-alex-${now}`,
        authorId: "alex.morgan",
        authorName: "alex.morgan",
        authorAvatar: avatar("photo-1534528741775-53994a69daeb"),
        mediaUri,
        createdAt: now,
        expiresAt: now + STORY_LIFETIME,
      }, ...current.stories],
    }));
  }, [sessionToken, account]);

  const markStoryViewed = useCallback((storyId: string) => {
    setState((current) => current.viewedStoryIds.includes(storyId)
      ? current
      : { ...current, viewedStoryIds: [...current.viewedStoryIds, storyId] });
  }, []);

  const toggleRecommendation = useCallback((postId: string) => {
    setState((current) => {
      const add = !current.recommendedPostIds.includes(postId);
      return {
        ...current,
        recommendedPostIds: add
          ? [...current.recommendedPostIds, postId]
          : current.recommendedPostIds.filter((id) => id !== postId),
        posts: current.posts.map((post) => post.id === postId
          ? { ...post, recommendations: Math.max(0, post.recommendations + (add ? 1 : -1)) }
          : post),
      };
    });
  }, []);

  const toggleLike = useCallback((postId: string) => {
    setState((current) => {
      const like = !current.likedPostIds.includes(postId);
      return {
        ...current,
        likedPostIds: like
          ? [...current.likedPostIds, postId]
          : current.likedPostIds.filter((id) => id !== postId),
        posts: current.posts.map((post) => post.id === postId
          ? { ...post, likes: Math.max(0, post.likes + (like ? 1 : -1)) }
          : post),
      };
    });
    if (sessionToken && remotePosts.some((post) => post.id === postId)) {
      apiRequest<{ liked: boolean }>(`/api/posts/${postId}/like`, sessionToken, { method: "POST" })
        .then(({ liked }) => setRemotePosts((current) => current.map((post) =>
          post.id === postId ? { ...post, likes: Math.max(0, post.likes + (liked ? 1 : -1)) } : post,
        )))
        .catch((error: unknown) => setStorageError(error instanceof Error ? error.message : "Impossible d’enregistrer le j’aime."));
    }
  }, [sessionToken, remotePosts]);

  const toggleSave = useCallback((postId: string) => {
    setState((current) => ({
      ...current,
      savedPostIds: current.savedPostIds.includes(postId)
        ? current.savedPostIds.filter((id) => id !== postId)
        : [...current.savedPostIds, postId],
    }));
    if (sessionToken && remotePosts.some((post) => post.id === postId)) {
        apiRequest(`/api/posts/${postId}/save`, sessionToken, { method: "POST" })
          .catch((error: unknown) => setStorageError(error instanceof Error ? error.message : "Impossible d’enregistrer le favori."));
    }
  }, [sessionToken, remotePosts]);

  const toggleRepost = useCallback((postId: string) => {
    setState((current) => {
      const originalId = current.posts.find((post) => post.id === postId)?.repostOfPostId ?? postId;
      if (current.repostedPostIds.includes(originalId)) {
        return {
          ...current,
          repostedPostIds: current.repostedPostIds.filter((id) => id !== originalId),
          posts: current.posts
            .filter((post) => !(post.author.id === "alex.morgan" && post.repostOfPostId === originalId))
            .map((post) => post.id === originalId ? { ...post, reposts: Math.max(0, post.reposts - 1) } : post),
        };
      }
      const original = current.posts.find((post) => post.id === originalId);
      if (!original) {
        return { ...current, repostedPostIds: [...current.repostedPostIds, originalId] };
      }
      const repost: Post = {
        ...original,
        id: `repost-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        author: {
          ...original.author,
          id: "alex.morgan",
          username: "alex.morgan",
          avatar: avatar("photo-1534528741775-53994a69daeb"),
        },
        recommendations: 0,
        likes: 0,
        reposts: 0,
        createdAt: "à l’instant",
        repostOfPostId: originalId,
      };
      return {
        ...current,
        repostedPostIds: [...current.repostedPostIds, originalId],
        posts: [
          repost,
          ...current.posts.map((post) => post.id === originalId ? { ...post, reposts: post.reposts + 1 } : post),
        ],
      };
    });
    if (sessionToken && remotePosts.some((post) => post.id === postId)) {
      apiRequest<{ reposted: boolean }>(`/api/posts/${postId}/repost`, sessionToken, { method: "POST" })
        .then(({ reposted }) => setRemotePosts((current) => {
          const original = current.find((post) => post.id === postId);
          if (!original) return current;
          const repostId = `${account?.id}:${postId}`;
          if (reposted) {
            return [
              {
                ...original,
                id: repostId,
                repostOfPostId: postId,
                repostedBy: account?.username ?? "Vous",
                createdAt: "à l’instant",
              },
              ...current.map((post) => post.id === postId ? { ...post, reposts: post.reposts + 1 } : post),
            ];
          }
          return current
            .filter((post) => post.id !== repostId)
            .map((post) => post.id === postId ? { ...post, reposts: Math.max(0, post.reposts - 1) } : post);
        }))
        .catch((error: unknown) => setStorageError(error instanceof Error ? error.message : "Impossible de republier."));
    }
  }, [sessionToken, remotePosts, account]);

  const addComment = useCallback((postId: string, text: string) => {
    const cleanText = text.trim();
    if (!cleanText) return;
    setState((current) => ({
      ...current,
      commentsByPost: {
        ...current.commentsByPost,
        [postId]: [
          ...(current.commentsByPost[postId] ?? []),
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            author: "alex.morgan",
            text: cleanText,
            createdAt: Date.now(),
          },
        ],
      },
    }));
    if (sessionToken && remotePosts.some((post) => post.id === postId)) {
      apiRequest(`/api/posts/${postId}/comments`, sessionToken, {
        method: "POST",
        body: JSON.stringify({ text: cleanText }),
      }).catch((error: unknown) => setStorageError(error instanceof Error ? error.message : "Impossible d’envoyer le commentaire."));
    }
  }, [sessionToken, remotePosts]);

  const toggleFollow = useCallback((playerId: string) => {
    setState((current) => ({
      ...current,
      followedPlayerIds: current.followedPlayerIds.includes(playerId)
        ? current.followedPlayerIds.filter((id) => id !== playerId)
        : [...current.followedPlayerIds, playerId],
    }));
    if (
      sessionToken
      && playerId !== account?.id
      && (
        remotePlayers.some((player) => player.id === playerId)
        || remotePosts.some((post) => post.author.id === playerId)
      )
    ) {
      apiRequest<{ following: boolean }>(`/api/follows/${playerId}`, sessionToken, { method: "POST" })
        .then(({ following }) => {
          setRemoteFollowedIds((current) => following
            ? [...new Set([...current, playerId])]
            : current.filter((id) => id !== playerId));
        })
        .catch((error: unknown) => setStorageError(error instanceof Error ? error.message : "Impossible de modifier l’abonnement."));
    }
  }, [sessionToken, remotePlayers, remotePosts, account]);

  const blockPlayer = useCallback((playerId: string) => {
    setState((current) => ({
      ...current,
      blockedPlayerIds: current.blockedPlayerIds.includes(playerId)
        ? current.blockedPlayerIds
        : [...current.blockedPlayerIds, playerId],
    }));
    if (sessionToken && remotePlayers.some((player) => player.id === playerId)) {
      apiRequest(`/api/blocks/${playerId}`, sessionToken, { method: "POST" })
        .catch((error: unknown) => setStorageError(error instanceof Error ? error.message : "Impossible de bloquer ce compte."));
    }
  }, [sessionToken, remotePlayers]);

  const unblockPlayer = useCallback((playerId: string) => {
    setState((current) => ({
      ...current,
      blockedPlayerIds: current.blockedPlayerIds.filter((id) => id !== playerId),
    }));
    if (sessionToken && remotePlayers.some((player) => player.id === playerId)) {
      apiRequest(`/api/blocks/${playerId}`, sessionToken, { method: "DELETE" })
        .catch((error: unknown) => setStorageError(error instanceof Error ? error.message : "Impossible de débloquer ce compte."));
    }
  }, [sessionToken, remotePlayers]);

  const reportPlayer = useCallback((_playerId: string, _reason: string) => {
    setState((current) => ({
      ...current,
      reports: [...current.reports, { playerId: _playerId, reason: _reason, createdAt: Date.now() }],
    }));
    if (sessionToken && remotePlayers.some((player) => player.id === _playerId)) {
      apiRequest("/api/reports", sessionToken, {
        method: "POST",
        body: JSON.stringify({ targetUserId: _playerId, reason: _reason }),
      }).catch((error: unknown) => setStorageError(error instanceof Error ? error.message : "Impossible d’envoyer le signalement."));
    }
  }, [sessionToken, remotePlayers]);

  const value = useMemo(
    () => ({
      posts: visiblePosts,
      players,
      followedPlayers: sessionToken ? new Set(remoteFollowedIds) : followedPlayers,
      recommendedPosts,
      likedPosts,
      savedPosts,
      repostedPosts,
      blockedPlayers: new Set(state.blockedPlayerIds),
      stories: visibleStories,
      viewedStories,
      commentsByPost: state.commentsByPost,
      reportCount: state.reports.length,
      storageError,
      apiConfigured: isApiConfigured,
      sessionToken,
      account,
      login,
      register,
      logout,
      addPost,
      addStory,
      markStoryViewed,
      toggleRecommendation,
      toggleLike,
      toggleSave,
      toggleRepost,
      addComment,
      toggleFollow,
      blockPlayer,
      unblockPlayer,
      reportPlayer,
    }),
    [
      state,
      visiblePosts,
      visibleStories,
      players,
      followedPlayers,
      recommendedPosts,
      likedPosts,
      savedPosts,
      repostedPosts,
      blockedPlayers,
      viewedStories,
      storageError,
      sessionToken,
      remoteFollowedIds,
      account,
      addPost,
      addStory,
      markStoryViewed,
      toggleRecommendation,
      toggleLike,
      toggleSave,
      toggleRepost,
      addComment,
      toggleFollow,
      blockPlayer,
      unblockPlayer,
      reportPlayer,
      login,
      register,
      logout,
    ],
  );

  return (
    <NexusContext.Provider value={value}>
      {loaded ? children : <LoadingScreen />}
    </NexusContext.Provider>
  );
}

export function useNexus() {
  const context = useContext(NexusContext);
  if (!context) throw new Error("useNexus doit être utilisé dans NexusProvider.");
  return context;
}
