import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
  location?: string;
  emoji?: string;
  collaborators?: string[];
  commentsEnabled?: boolean;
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

export type Competition = {
  id: string;
  title: string;
  description: string;
  teamSize: string;
  format: string;
  maxTeams: number;
  region: string;
  minimumRank: string;
  startDate: string;
  registrationDeadline: string;
  reward: string;
  rules: string;
  visibility: "Public" | "Privé";
  status: "pending_review";
  createdAt: string;
};

type CreateCompetition = Omit<Competition, "id" | "status" | "createdAt"> & {
  accessCode?: string;
};

type RemoteCompetition = {
  id: string;
  title: string;
  description: string;
  team_size: string;
  format: string;
  max_teams: number;
  region: string;
  minimum_rank: string;
  start_date: string;
  registration_deadline: string;
  reward: string;
  rules: string;
  visibility: "Public" | "Privé";
  status: "pending_review";
  created_at: string;
};

function mapCompetition(row: RemoteCompetition): Competition {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    teamSize: row.team_size,
    format: row.format,
    maxTeams: row.max_teams,
    region: row.region,
    minimumRank: row.minimum_rank,
    startDate: row.start_date,
    registrationDeadline: row.registration_deadline,
    reward: row.reward,
    rules: row.rules,
    visibility: row.visibility,
    status: row.status,
    createdAt: row.created_at,
  };
}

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

type CreatePost = Omit<Post, "id" | "author" | "recommendations" | "likes" | "reposts" | "createdAt"> & {
  localAuthor?: Pick<Player, "id" | "username" | "avatar">;
};

type PersistedState = {
  posts: Post[];
  followedPlayerIds: string[];
  recommendedPostIds: string[];
  likedPostIds: string[];
  savedPostIds: string[];
  repostedPostIds: string[];
  archivedPostIds: string[];
  blockedPlayerIds: string[];
  stories: Story[];
  viewedStoryIds: string[];
  commentsByPost: Record<string, PostComment[]>;
  reports: { playerId: string; reason: string; createdAt: number }[];
};

type NexusContextValue = {
  posts: Post[];
  competitions: Competition[];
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
  createCompetition: (competition: CreateCompetition) => Promise<void>;
  deletePost: (postId: string) => Promise<void>;
  archivePost: (postId: string) => Promise<void>;
  addStory: (mediaUri: string) => Promise<void>;
  markStoryViewed: (storyId: string) => void;
  toggleRecommendation: (postId: string) => void;
  toggleLike: (postId: string) => void;
  toggleSave: (postId: string) => void;
  toggleRepost: (postId: string) => void;
  addComment: (postId: string, text: string) => void;
  toggleFollow: (playerId: string) => void;
  removeFollower: (playerId: string) => Promise<void>;
  unfollowPlayer: (playerId: string) => Promise<void>;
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
    archivedPostIds: [],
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
  const [remoteCompetitions, setRemoteCompetitions] = useState<Competition[]>([]);
  const [remotePlayers, setRemotePlayers] = useState<Player[]>([]);
  const [remoteStories, setRemoteStories] = useState<Story[]>([]);
  const [remoteFollowedIds, setRemoteFollowedIds] = useState<string[]>([]);
  const archivingPostIds = useRef(new Set<string>());
  const likeRequestVersions = useRef(new Map<string, number>());
  const saveRequestVersions = useRef(new Map<string, number>());
  const repostRequestVersions = useRef(new Map<string, number>());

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
          const persisted = parsed as PersistedState;
          setState({
            ...persisted,
            archivedPostIds: Array.isArray(persisted.archivedPostIds)
              ? [...new Set(persisted.archivedPostIds.filter((id): id is string => typeof id === "string"))]
              : [],
          });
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
      setRemoteCompetitions([]);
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
      location: string | null;
      emoji: string | null;
      collaborators: string[];
      comments_enabled: boolean;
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
      apiRequest<{ competitions: RemoteCompetition[] }>("/api/competitions", sessionToken),
      apiRequest<{ players: RemotePlayer[] }>("/api/players", sessionToken),
      apiRequest<{ stories: RemoteStory[] }>("/api/stories", sessionToken),
      apiRequest<{ blocks: RemoteBlock[] }>("/api/blocks", sessionToken),
    ]).then(([feed, competitionList, playerList, storyList, blockList]) => {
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
        location: row.location ?? undefined,
        emoji: row.emoji ?? undefined,
        collaborators: row.collaborators ?? [],
        commentsEnabled: row.comments_enabled,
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
      setRemoteCompetitions(competitionList.competitions.map(mapCompetition));
      setState((current) => ({
        ...current,
        likedPostIds: [...new Set(feed.posts.filter((post) => post.liked).map((post) => post.original_id))],
        savedPostIds: [...new Set(feed.posts.filter((post) => post.saved).map((post) => post.original_id))],
        repostedPostIds: [...new Set(feed.posts.filter((post) => post.reposted).map((post) => post.original_id))],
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
  const visiblePosts = sessionToken
    ? remotePosts
    : state.posts.filter((post) => !state.archivedPostIds.includes(post.id)
      && !state.archivedPostIds.includes(post.repostOfPostId ?? ""));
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
    const { localAuthor, ...postData } = post;
    if (sessionToken) {
      const mediaUrl = postData.mediaUri && postData.mediaKind
        ? await uploadMedia(postData.mediaUri, postData.mediaKind, sessionToken)
        : postData.mediaUri;
      const result = await apiRequest<{ post: { id: string; created_at: string } }>("/api/posts", sessionToken, {
        method: "POST",
        body: JSON.stringify({
          kind: postData.kind,
          caption: postData.caption,
          location: postData.location,
          emoji: postData.emoji,
          collaborators: postData.collaborators ?? [],
          commentsEnabled: postData.commentsEnabled ?? true,
          rank: postData.rank,
          role: postData.role,
          mediaUrl,
          mediaKind: postData.mediaKind,
          hero: postData.hero,
          buildItems: postData.buildItems,
        }),
      });
      if (!account) throw new Error("Profil de compte indisponible.");
      const remotePost: Post = {
        ...postData,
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
        ...postData,
        id: `${createdAtEpoch}-${Math.random().toString(36).slice(2, 8)}`,
        author: {
          ...PLAYERS[0],
          id: localAuthor?.id ?? "alex.morgan",
          username: localAuthor?.username ?? "alex.morgan",
          rank: postData.rank,
          role: postData.role,
          avatar: localAuthor?.avatar ?? avatar("photo-1534528741775-53994a69daeb"),
        },
        recommendations: 0,
        likes: 0,
        reposts: 0,
        createdAt: "à l’instant",
        createdAtEpoch,
      }, ...current.posts],
    }));
  }, [sessionToken, account]);

  const createCompetition = useCallback(async (competition: CreateCompetition) => {
    if (!sessionToken) {
      throw new Error("Connectez-vous pour enregistrer une compétition dans Neon.");
    }
    const result = await apiRequest<{ competition: RemoteCompetition }>("/api/competitions", sessionToken, {
      method: "POST",
      body: JSON.stringify(competition),
    });
    const created = mapCompetition(result.competition);
    setRemoteCompetitions((current) => [created, ...current.filter((item) => item.id !== created.id)]);
  }, [sessionToken]);

  const deletePost = useCallback(async (postId: string) => {
    const post = visiblePosts.find((item) => item.id === postId);
    const isOwner = sessionToken
      ? post?.author.id === account?.id
      : post?.author.id === "alex.morgan";
    if (!post || !isOwner) {
      throw new Error("Vous pouvez uniquement supprimer vos propres publications.");
    }

    if (sessionToken) {
      await apiRequest(`/api/posts/${encodeURIComponent(postId)}`, sessionToken, { method: "DELETE" });
      setRemotePosts((current) => current.filter(
        (item) => item.id !== postId && item.repostOfPostId !== postId,
      ));
    } else {
      setState((current) => ({
        ...current,
        posts: current.posts.filter(
          (item) => item.id !== postId && item.repostOfPostId !== postId,
        ),
      }));
    }
    setState((current) => ({
      ...current,
      likedPostIds: current.likedPostIds.filter((id) => id !== postId),
      savedPostIds: current.savedPostIds.filter((id) => id !== postId),
      repostedPostIds: current.repostedPostIds.filter((id) => id !== postId),
      commentsByPost: Object.fromEntries(
        Object.entries(current.commentsByPost).filter(([id]) => id !== postId),
      ),
    }));
  }, [sessionToken, visiblePosts, account]);

  const archivePost = useCallback(async (postId: string) => {
    const sourcePosts = sessionToken ? remotePosts : state.posts;
    const originalPostId = sourcePosts.find((post) => post.id === postId)?.repostOfPostId ?? postId;
    if (archivingPostIds.current.has(originalPostId)) return;
    archivingPostIds.current.add(originalPostId);
    try {
      if (sessionToken) {
        await apiRequest(`/api/posts/${encodeURIComponent(originalPostId)}/archive`, sessionToken, {
          method: "POST",
        });
        setRemotePosts((current) => current.filter((post) =>
          post.id !== originalPostId && post.repostOfPostId !== originalPostId,
        ));
        return;
      }

      const post = state.posts.find((item) => item.id === originalPostId);
      if (!post || post.author.id !== "alex.morgan") {
        throw new Error("Vous pouvez uniquement archiver vos propres publications.");
      }
      setState((current) => ({
        ...current,
        archivedPostIds: current.archivedPostIds.includes(originalPostId)
          ? current.archivedPostIds
          : [...current.archivedPostIds, originalPostId],
      }));
    } finally {
      archivingPostIds.current.delete(originalPostId);
    }
  }, [sessionToken, remotePosts, state.posts]);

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
    const shouldLike = !state.likedPostIds.includes(postId);
    const isRemotePost = Boolean(sessionToken && remotePosts.some((post) => post.id === postId));
    setState((current) => {
      return {
        ...current,
        likedPostIds: shouldLike
          ? [...new Set([...current.likedPostIds, postId])]
          : current.likedPostIds.filter((id) => id !== postId),
        posts: isRemotePost ? current.posts : current.posts.map((post) => post.id === postId
          ? { ...post, likes: Math.max(0, post.likes + (shouldLike ? 1 : -1)) }
          : post),
      };
    });
    if (isRemotePost && sessionToken) {
      setRemotePosts((current) => current.map((post) => post.id === postId
        ? { ...post, likes: Math.max(0, post.likes + (shouldLike ? 1 : -1)) }
        : post));
      const version = (likeRequestVersions.current.get(postId) ?? 0) + 1;
      likeRequestVersions.current.set(postId, version);
      apiRequest<{ liked: boolean }>(`/api/posts/${postId}/like`, sessionToken, { method: "POST" })
        .then(({ liked }) => {
          if (likeRequestVersions.current.get(postId) !== version || liked === shouldLike) return;
          setState((current) => ({
            ...current,
            likedPostIds: liked
              ? [...new Set([...current.likedPostIds, postId])]
              : current.likedPostIds.filter((id) => id !== postId),
          }));
          setRemotePosts((current) => current.map((post) => post.id === postId
            ? { ...post, likes: Math.max(0, post.likes + (liked ? 1 : -1)) }
            : post));
        })
        .catch((error: unknown) => setStorageError(error instanceof Error ? error.message : "Impossible d’enregistrer le j’aime."));
    }
  }, [sessionToken, remotePosts, state.likedPostIds]);

  const toggleSave = useCallback((postId: string) => {
    const originalPostId = remotePosts.find((post) => post.id === postId)?.repostOfPostId ?? postId;
    const isRemotePost = Boolean(sessionToken && remotePosts.some((post) => post.id === originalPostId));
    const wasSaved = state.savedPostIds.includes(originalPostId);
    const shouldSave = !wasSaved;
    const updateSavedState = (saved: boolean) => setState((current) => ({
      ...current,
      savedPostIds: saved
        ? [...new Set([...current.savedPostIds, originalPostId])]
        : current.savedPostIds.filter((id) => id !== originalPostId),
    }));
    updateSavedState(shouldSave);

    if (isRemotePost && sessionToken) {
      const version = (saveRequestVersions.current.get(originalPostId) ?? 0) + 1;
      saveRequestVersions.current.set(originalPostId, version);
      apiRequest<{ saved: boolean }>(`/api/posts/${encodeURIComponent(originalPostId)}/save`, sessionToken, {
        method: "POST",
      })
        .then(({ saved }) => {
          if (saveRequestVersions.current.get(originalPostId) === version && saved !== shouldSave) {
            updateSavedState(saved);
          }
        })
        .catch((error: unknown) => setStorageError(error instanceof Error ? error.message : "Impossible d’enregistrer le favori."));
    }
  }, [sessionToken, remotePosts, state.savedPostIds]);

  const toggleRepost = useCallback((postId: string) => {
    const originalPostId = remotePosts.find((post) => post.id === postId)?.repostOfPostId ?? postId;
    if (sessionToken && remotePosts.some((post) => post.id === originalPostId)) {
      const shouldRepost = !state.repostedPostIds.includes(originalPostId);
      setState((current) => ({
        ...current,
        repostedPostIds: shouldRepost
          ? [...new Set([...current.repostedPostIds, originalPostId])]
          : current.repostedPostIds.filter((id) => id !== originalPostId),
      }));
      setRemotePosts((current) => current.map((post) => post.id === originalPostId
        ? { ...post, reposts: Math.max(0, post.reposts + (shouldRepost ? 1 : -1)) }
        : post));
      const version = (repostRequestVersions.current.get(originalPostId) ?? 0) + 1;
      repostRequestVersions.current.set(originalPostId, version);
      apiRequest<{ reposted: boolean }>(
        `/api/posts/${encodeURIComponent(originalPostId)}/repost`,
        sessionToken,
        { method: "POST" },
      )
        .then(({ reposted }) => {
          if (repostRequestVersions.current.get(originalPostId) !== version) return;
          if (reposted !== shouldRepost) {
            setState((current) => ({
              ...current,
              repostedPostIds: reposted
                ? [...new Set([...current.repostedPostIds, originalPostId])]
                : current.repostedPostIds.filter((id) => id !== originalPostId),
            }));
            setRemotePosts((current) => current.map((post) => post.id === originalPostId
              ? { ...post, reposts: Math.max(0, post.reposts + (reposted ? 1 : -1)) }
              : post));
          }
          setState((current) => {
            const ids = new Set(current.repostedPostIds);
            if (reposted) ids.add(originalPostId);
            else ids.delete(originalPostId);
            return { ...current, repostedPostIds: [...ids] };
          });
          setRemotePosts((current) => {
            const original = current.find((post) => post.id === originalPostId);
            if (!original) return current;
            const repostId = `${account?.id}:${originalPostId}`;
            const alreadyReposted = current.some((post) => post.id === repostId);
            if (reposted) {
              return [
                ...(alreadyReposted ? [] : [{
                  ...original,
                  id: repostId,
                  repostOfPostId: originalPostId,
                  repostedBy: account?.username ?? "Vous",
                  createdAt: "à l’instant",
                }]),
                ...current,
              ];
            }
            return current
              .filter((post) => post.id !== repostId);
          });
        })
        .catch((error: unknown) => setStorageError(error instanceof Error ? error.message : "Impossible de republier."));
      return;
    }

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
        repostedBy: "Vous",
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
  }, [sessionToken, remotePosts, account, state.repostedPostIds]);

  const addComment = useCallback((postId: string, text: string) => {
    const cleanText = text.trim();
    if (!cleanText) return;
    if (visiblePosts.find((post) => post.id === postId)?.commentsEnabled === false) return;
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
  }, [sessionToken, visiblePosts, remotePosts]);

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

  const removeFollower = useCallback(async (playerId: string) => {
    if (!sessionToken) throw new Error("Connectez-vous pour gérer vos abonnés.");
    await apiRequest(`/api/followers/${encodeURIComponent(playerId)}`, sessionToken, { method: "DELETE" });
  }, [sessionToken]);

  const unfollowPlayer = useCallback(async (playerId: string) => {
    if (!sessionToken) throw new Error("Connectez-vous pour gérer vos abonnements.");
    await apiRequest(`/api/following/${encodeURIComponent(playerId)}`, sessionToken, { method: "DELETE" });
    setRemoteFollowedIds((current) => current.filter((id) => id !== playerId));
    setState((current) => ({
      ...current,
      followedPlayerIds: current.followedPlayerIds.filter((id) => id !== playerId),
    }));
  }, [sessionToken]);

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
      competitions: remoteCompetitions,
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
      createCompetition,
      deletePost,
      archivePost,
      addStory,
      markStoryViewed,
      toggleRecommendation,
      toggleLike,
      toggleSave,
      toggleRepost,
      addComment,
      toggleFollow,
      removeFollower,
      unfollowPlayer,
      blockPlayer,
      unblockPlayer,
      reportPlayer,
    }),
    [
      state,
      visiblePosts,
      remoteCompetitions,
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
      createCompetition,
      deletePost,
      archivePost,
      addStory,
      markStoryViewed,
      toggleRecommendation,
      toggleLike,
      toggleSave,
      toggleRepost,
      addComment,
      toggleFollow,
      removeFollower,
      unfollowPlayer,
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
