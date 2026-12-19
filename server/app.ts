import bcrypt from "bcryptjs";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { pool } from "./db.js";
import { createAccessToken, requireAuth, type AuthenticatedRequest } from "./auth.js";

const rankSchema = z.enum(["Mythique", "Légende", "Épique", "Maître", "Grand Maître"]);
const roleSchema = z.enum(["Jungle", "Gold Lane", "Mid Lane", "EXP Lane", "Roam"]);
const postKindSchema = z.enum(["Moment", "Vidéo", "Build"]);
const reportReasonSchema = z.enum([
  "Harcèlement ou intimidation",
  "Contenu inapproprié",
  "Triche ou comportement abusif",
  "Spam ou publicité",
]);
const mediaKindSchema = z.enum(["image", "video"]);
const mediaContentTypeSchema = z.enum([
  "image/jpeg", "image/png", "image/webp",
  "video/mp4", "video/quicktime", "video/webm",
]);
const competitionTeamSizeSchema = z.enum(["5 contre 5 (standard)", "3 contre 3", "2 contre 2", "1 contre 1"]);
const competitionFormatSchema = z.enum([
  "Élimination directe",
  "Double élimination",
  "Groupes puis élimination",
  "Championnat (toutes les équipes se rencontrent)",
]);
const competitionRegionSchema = z.enum(["Afrique", "Europe", "Asie", "Amérique"]);
const competitionVisibilitySchema = z.enum(["Public", "Privé"]);
const competitionMinimumRankSchema = z.enum([
  "Sans restriction", "Mythique", "Légende", "Épique", "Maître", "Grand Maître",
]);

function configuredHttpsUrl(value: string | undefined, name: string, allowPath = false) {
  if (!value) return undefined;
  const parsed = new URL(value);
  if (parsed.protocol !== "https:" || (!allowPath && parsed.pathname !== "/") || parsed.search || parsed.hash) {
    throw new Error(`${name} must be an HTTPS URL${allowPath ? "" : " without a path"}.`);
  }
  return parsed.toString().replace(/\/+$/, "");
}

const r2Endpoint = configuredHttpsUrl(process.env.R2_ENDPOINT, "R2_ENDPOINT");
const r2PublicBaseUrl = configuredHttpsUrl(process.env.R2_PUBLIC_BASE_URL, "R2_PUBLIC_BASE_URL", true);
const r2BucketName = process.env.R2_BUCKET_NAME;
const r2AccessKeyId = process.env.R2_ACCESS_KEY_ID;
const r2SecretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const r2Client = r2Endpoint && r2AccessKeyId && r2SecretAccessKey
  ? new S3Client({
      region: "auto",
      endpoint: r2Endpoint,
      forcePathStyle: true,
      credentials: { accessKeyId: r2AccessKeyId, secretAccessKey: r2SecretAccessKey },
    })
  : null;

const asyncRoute = (
  handler: (request: AuthenticatedRequest, response: Response) => Promise<void>,
) => (request: Request, response: Response, next: NextFunction) => {
  Promise.resolve(handler(request as AuthenticatedRequest, response)).catch(next);
};

function isValidMediaUrl(value: string | undefined) {
  if (!value) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function uuidParam(request: Request, key = "id") {
  return z.string().uuid().parse(request.params[key]);
}

export function createApp() {
  const app = express();
  const allowedOrigins = (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Origin is not allowed."));
    },
    allowedHeaders: ["Content-Type", "Authorization"],
  }));
  app.use(express.json({ limit: "100kb" }));
  app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }));
  app.use("/api/media/sign", rateLimit({ windowMs: 15 * 60 * 1000, limit: 40 }));

  app.get("/health", asyncRoute(async (_request, response) => {
    await pool.query("select 1");
    response.json({ status: "ok", database: "connected" });
  }));

  app.post("/api/auth/register", asyncRoute(async (request, response) => {
    const parsed = z.object({
      username: z.string().trim().min(2).max(30).regex(/^[a-zA-Z0-9_.]+$/),
      password: z.string().min(12).max(128).refine((value) => Buffer.byteLength(value, "utf8") <= 72),
      rank: rankSchema.default("Mythique"),
      role: roleSchema.default("Jungle"),
    }).safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: "Nom (2–30 caractères) ou mot de passe invalide (12–128 caractères, 72 octets maximum)." });
      return;
    }

    const username = parsed.data.username.toLowerCase();
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const result = await pool.query(
      `insert into public.profiles (username, password_hash, rank, role)
       values ($1, $2, $3, $4)
       returning id, username, rank, role, avatar_url, status, created_at`,
      [username, passwordHash, parsed.data.rank, parsed.data.role],
    );
    const user = result.rows[0] as {
      id: string; username: string; rank: string; role: string;
      avatar_url: string | null; status: string; created_at: Date;
    };
    const token = await createAccessToken(user.id, user.username);
    response.status(201).json({
      token,
      user: {
        id: user.id,
        username: user.username,
        rank: user.rank,
        role: user.role,
        avatar: user.avatar_url,
        status: user.status,
        createdAt: user.created_at,
      },
    });
  }));

  app.post("/api/auth/login", asyncRoute(async (request, response) => {
    const parsed = z.object({
      username: z.string().trim().min(2).max(30),
      password: z.string().min(1).max(128),
    }).safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: "Identifiants invalides." });
      return;
    }
    const result = await pool.query(
      `select id, username, password_hash, rank, role, avatar_url, status, created_at
       from public.profiles where username = $1`,
      [parsed.data.username.toLowerCase()],
    );
    const user = result.rows[0] as {
      id: string; username: string; password_hash: string; rank: string; role: string;
      avatar_url: string | null; status: string; created_at: Date;
    } | undefined;
    if (!user || !(await bcrypt.compare(parsed.data.password, user.password_hash))) {
      response.status(401).json({ error: "Nom ou mot de passe incorrect." });
      return;
    }
    const token = await createAccessToken(user.id, user.username);
    response.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        rank: user.rank,
        role: user.role,
        avatar: user.avatar_url,
        status: user.status,
        createdAt: user.created_at,
      },
    });
  }));

  app.get("/api/me", requireAuth, asyncRoute(async (request, response) => {
    const result = await pool.query(
      `select id, username, rank, role, avatar_url, status, created_at
       from public.profiles where id = $1`,
      [request.user!.id],
    );
    if (!result.rows[0]) {
      response.status(404).json({ error: "Profil introuvable." });
      return;
    }
    response.json({ user: result.rows[0] });
  }));

  app.put("/api/me/avatar", requireAuth, asyncRoute(async (request, response) => {
    const parsed = z.object({
      avatarUrl: z.string().url().max(2048),
    }).safeParse(request.body);
    if (!parsed.success || !isValidMediaUrl(parsed.data?.avatarUrl)) {
      response.status(400).json({ error: "L’avatar doit être une URL HTTPS hébergée." });
      return;
    }
    const result = await pool.query(
      `update public.profiles
       set avatar_url = $2
       where id = $1
       returning id, username, rank, role, avatar_url, status, created_at`,
      [request.user!.id, parsed.data.avatarUrl],
    );
    if (!result.rows[0]) {
      response.status(404).json({ error: "Profil introuvable." });
      return;
    }
    response.json({ user: result.rows[0] });
  }));

  const highlightItemSchema = z.object({
    id: z.string().min(1).max(80),
    url: z.string().url().max(2048),
    type: mediaKindSchema,
    createdAt: z.iso.datetime(),
  });
  const highlightSchema = z.object({
    id: z.string().min(1).max(80),
    title: z.string().trim().min(1).max(30),
    coverId: z.string().min(1).max(80),
    createdAt: z.iso.datetime(),
    items: z.array(highlightItemSchema).min(1).max(50),
  }).superRefine((highlight, context) => {
    if (!highlight.items.some((item) => item.id === highlight.coverId)) {
      context.addIssue({ code: "custom", path: ["coverId"], message: "La couverture doit être un média du contenu à la une." });
    }
    if (highlight.items.some((item) => !isValidMediaUrl(item.url))) {
      context.addIssue({ code: "custom", path: ["items"], message: "Les médias doivent utiliser une URL HTTPS hébergée." });
    }
  });

  app.get("/api/me/highlights", requireAuth, asyncRoute(async (request, response) => {
    const result = await pool.query<{ highlights: unknown }>(
      "select highlights from public.profiles where id = $1",
      [request.user!.id],
    );
    if (!result.rows[0]) {
      response.status(404).json({ error: "Profil introuvable." });
      return;
    }
    response.json({ highlights: result.rows[0].highlights });
  }));

  app.put("/api/me/highlights", requireAuth, asyncRoute(async (request, response) => {
    const parsed = z.object({
      highlights: z.array(highlightSchema).max(50),
    }).safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: "Les contenus à la une sont invalides." });
      return;
    }
    const result = await pool.query<{ highlights: unknown }>(
      `update public.profiles
       set highlights = $2::jsonb
       where id = $1
       returning highlights`,
      [request.user!.id, JSON.stringify(parsed.data.highlights)],
    );
    if (!result.rows[0]) {
      response.status(404).json({ error: "Profil introuvable." });
      return;
    }
    response.json({ highlights: result.rows[0].highlights });
  }));

  app.get("/api/users/:username", asyncRoute(async (request, response) => {
    const username = z.string().trim().min(2).max(30).parse(request.params.username);
    const result = await pool.query(
      `select p.id, p.username, p.rank, p.role, p.avatar_url,
              p.highlights,
              (select count(*)::int from public.posts posts
               where posts.author_id = p.id
                 and not exists(select 1 from public.archived_posts a
                   where a.user_id = p.id and a.post_id = posts.id)) as post_count,
              (select count(*)::int from public.follows f where f.followed_id = p.id) as followers_count,
              (select count(*)::int from public.follows f where f.follower_id = p.id) as following_count,
              case when p.note_expires_at > now() then p.note_text else null end as note_text,
              case when p.note_expires_at > now() then p.note_updated_at else null end as note_updated_at,
              case when p.note_expires_at > now() then p.note_expires_at else null end as note_expires_at
       from public.profiles p
       where lower(p.username) = lower($1)`,
      [username],
    );
    if (!result.rows[0]) {
      response.status(404).json({ error: "Profil introuvable." });
      return;
    }
    response.json({ profile: result.rows[0] });
  }));

  app.get("/api/users/:username/relations", requireAuth, asyncRoute(async (request, response) => {
    const username = z.string().trim().min(2).max(30).parse(request.params.username);
    const tab = z.enum(["followers", "following"]).parse(request.query.tab ?? "followers");
    const owner = await pool.query<{ id: string }>(
      "select id from public.profiles where lower(username) = lower($1)",
      [username],
    );
    if (!owner.rows[0]) {
      response.status(404).json({ error: "Profil introuvable." });
      return;
    }
    const relations = await pool.query(
      `select p.id, p.username, p.rank, p.role, p.avatar_url, p.status
       from public.follows f
       join public.profiles p on p.id = case when $2 = 'followers' then f.follower_id else f.followed_id end
       where case when $2 = 'followers' then f.followed_id else f.follower_id end = $1
       order by f.created_at desc
       limit 500`,
      [owner.rows[0].id, tab],
    );
    response.json({ relations: relations.rows });
  }));

  app.put("/api/me/note", requireAuth, asyncRoute(async (request, response) => {
    const parsed = z.object({ text: z.string().trim().max(60) }).safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: "La remarque doit contenir au maximum 60 caractères." });
      return;
    }
    const text = parsed.data.text || null;
    const result = await pool.query(
      `update public.profiles
       set note_text = $2,
           note_updated_at = case when $2 is null then null else now() end,
           note_expires_at = case when $2 is null then null else now() + interval '24 hours' end
       where id = $1
       returning note_text, note_updated_at, note_expires_at`,
      [request.user!.id, text],
    );
    if (!result.rows[0]) {
      response.status(404).json({ error: "Profil introuvable." });
      return;
    }
    response.json({ note: result.rows[0] });
  }));

  app.delete("/api/followers/:id", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    await pool.query(
      "delete from public.follows where follower_id = $1 and followed_id = $2",
      [id, request.user!.id],
    );
    response.status(204).end();
  }));

  app.delete("/api/following/:id", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    await pool.query(
      "delete from public.follows where follower_id = $1 and followed_id = $2",
      [request.user!.id, id],
    );
    response.status(204).end();
  }));

  app.post("/api/auth/logout", requireAuth, asyncRoute(async (request, response) => {
    await pool.query("delete from public.user_sessions where id = $1 and user_id = $2", [
      request.user!.sessionId, request.user!.id,
    ]);
    response.status(204).end();
  }));

  app.post("/api/me/ping", requireAuth, asyncRoute(async (request, response) => {
    await pool.query("update public.profiles set last_seen_at = now() where id = $1", [request.user!.id]);
    response.status(204).end();
  }));

  app.get("/api/competitions", requireAuth, asyncRoute(async (request, response) => {
    const result = await pool.query(
      `select id, title, description, team_size, format, max_teams, region, minimum_rank,
              start_date, registration_deadline, reward, rules, visibility, status, created_at
       from public.competitions
       where owner_id = $1
       order by created_at desc
       limit 100`,
      [request.user!.id],
    );
    response.json({ competitions: result.rows });
  }));

  app.post("/api/competitions", requireAuth, asyncRoute(async (request, response) => {
    const parsed = z.object({
      title: z.string().trim().min(1).max(80),
      description: z.string().trim().max(500).default(""),
      teamSize: competitionTeamSizeSchema,
      format: competitionFormatSchema,
      maxTeams: z.union([z.literal(8), z.literal(16), z.literal(32), z.literal(64)]),
      region: competitionRegionSchema,
      minimumRank: competitionMinimumRankSchema,
      startDate: z.iso.date(),
      registrationDeadline: z.iso.date(),
      reward: z.string().trim().max(300).default(""),
      rules: z.string().trim().min(1).max(1500),
      visibility: competitionVisibilitySchema,
      accessCode: z.string().trim().max(32).optional(),
    }).superRefine((value, context) => {
      const today = new Date().toISOString().slice(0, 10);
      if (value.startDate < today || value.registrationDeadline < today
        || value.registrationDeadline > value.startDate) {
        context.addIssue({
          code: "custom",
          path: ["startDate"],
          message: "Dates invalides.",
        });
      }
      if (value.visibility === "Privé" && !value.accessCode) {
        context.addIssue({
          code: "custom",
          path: ["accessCode"],
          message: "Un code d’accès est obligatoire pour un tournoi privé.",
        });
      }
    }).safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: "Vérifiez les informations, règles, dates et code d’accès de la compétition." });
      return;
    }

    const accessCodeHash = parsed.data.visibility === "Privé" && parsed.data.accessCode
      ? await bcrypt.hash(parsed.data.accessCode, 12)
      : null;
    const result = await pool.query(
      `insert into public.competitions (
         owner_id, title, description, team_size, format, max_teams, region, minimum_rank,
         start_date, registration_deadline, reward, rules, visibility, access_code_hash
       ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       returning id, title, description, team_size, format, max_teams, region, minimum_rank,
                 start_date, registration_deadline, reward, rules, visibility, status, created_at`,
      [
        request.user!.id,
        parsed.data.title,
        parsed.data.description,
        parsed.data.teamSize,
        parsed.data.format,
        parsed.data.maxTeams,
        parsed.data.region,
        parsed.data.minimumRank,
        parsed.data.startDate,
        parsed.data.registrationDeadline,
        parsed.data.reward,
        parsed.data.rules,
        parsed.data.visibility,
        accessCodeHash,
      ],
    );
    response.status(201).json({ competition: result.rows[0] });
  }));

  app.post("/api/media/sign", requireAuth, asyncRoute(async (request, response) => {
    if (!r2Client || !r2BucketName || !r2PublicBaseUrl) {
      response.status(503).json({ error: "Le stockage de médias R2 n’est pas encore configuré côté serveur." });
      return;
    }
    const parsed = z.object({
      kind: mediaKindSchema,
      contentType: mediaContentTypeSchema,
    }).safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: "Type de média invalide." });
      return;
    }

    const isImage = parsed.data.contentType.startsWith("image/");
    if ((parsed.data.kind === "image") !== isImage) {
      response.status(400).json({ error: "Le type de fichier ne correspond pas au média demandé." });
      return;
    }

    const extensions: Record<z.infer<typeof mediaContentTypeSchema>, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "video/mp4": "mp4",
      "video/quicktime": "mov",
      "video/webm": "webm",
    };
    const key = `users/${request.user!.id}/${randomUUID()}.${extensions[parsed.data.contentType]}`;
    const uploadUrl = await getSignedUrl(
      r2Client,
      new PutObjectCommand({
        Bucket: r2BucketName,
        Key: key,
        ContentType: parsed.data.contentType,
      }),
      { expiresIn: 600 },
    );

    response.json({
      uploadUrl,
      mediaUrl: `${r2PublicBaseUrl}/${key}`,
      contentType: parsed.data.contentType,
    });
  }));

  app.get("/api/players", requireAuth, asyncRoute(async (request, response) => {
    const parsed = z.object({
      q: z.string().trim().max(80).optional(),
      rank: rankSchema.optional(),
      role: roleSchema.optional(),
    }).safeParse(request.query);
    if (!parsed.success) {
      response.status(400).json({ error: "Filtres invalides." });
      return;
    }
    await pool.query("update public.profiles set last_seen_at = now() where id = $1", [request.user!.id]);
    const result = await pool.query(
      `select p.id, p.username, p.rank, p.role, p.avatar_url, p.status,
              p.last_seen_at > now() - interval '5 minutes' as online,
              coalesce(stats.win_rate, 0)::int as win_rate,
              coalesce(stats.weekly_score, 0)::int as weekly_score,
              exists(select 1 from public.follows f
                where f.follower_id = $1 and f.followed_id = p.id) as followed
       from public.profiles p
       left join public.player_stats stats on stats.profile_id = p.id
       where p.id <> $1
         and not exists(select 1 from public.blocks b
           where (b.blocker_id = $1 and b.blocked_id = p.id)
              or (b.blocker_id = p.id and b.blocked_id = $1))
         and ($2::text is null or p.username ilike '%' || $2 || '%')
         and ($3::text is null or p.rank = $3)
         and ($4::text is null or p.role = $4)
       order by p.last_seen_at desc nulls last, p.username
       limit 100`,
      [request.user!.id, parsed.data.q || null, parsed.data.rank ?? null, parsed.data.role ?? null],
    );
    response.json({ players: result.rows });
  }));

  app.get("/api/leaderboard", requireAuth, asyncRoute(async (request, response) => {
    await pool.query("update public.profiles set last_seen_at = now() where id = $1", [request.user!.id]);
    const result = await pool.query(
      `select p.id, p.username, p.rank, p.role, p.avatar_url as avatar, p.status,
              p.last_seen_at > now() - interval '5 minutes' as online,
              coalesce(stats.win_rate, 0)::int as "winRate",
              (coalesce(stats.weekly_score, 0) + coalesce(activity.post_points, 0))::int as "weeklyScore"
       from public.profiles p
       left join public.player_stats stats on stats.profile_id = p.id
       left join lateral (
         select count(*)::int * 10 as post_points
         from public.posts weekly_posts
         where weekly_posts.author_id = p.id
           and weekly_posts.created_at >= date_trunc('week', now())
       ) activity on true
       where not exists(select 1 from public.blocks b
         where (b.blocker_id = $1 and b.blocked_id = p.id)
            or (b.blocker_id = p.id and b.blocked_id = $1))
       order by "weeklyScore" desc, p.username
       limit 100`,
      [request.user!.id],
    );
    response.json({ players: result.rows });
  }));

  app.get("/api/feed", requireAuth, asyncRoute(async (request, response) => {
    const result = await pool.query(
      `with feed_rows as (
         select p.*, p.id::text as feed_id, null::text as reposted_by_username, null::uuid as reposter_id
         from public.posts p
         union all
         select p.*, concat(r.user_id::text, ':', p.id::text) as feed_id,
                reposter.username as reposted_by_username, r.user_id as reposter_id
         from public.posts p
         join public.post_reposts r on r.post_id = p.id
         join public.profiles reposter on reposter.id = r.user_id
       )
       select p.feed_id as id, p.id as original_id, p.reposted_by_username,
              p.author_id, p.kind, p.caption, p.rank, p.role, p.media_url,
              p.media_kind, p.hero, p.build_items, p.location, p.emoji,
              p.collaborators, p.comments_enabled, p.created_at,
              u.username, u.avatar_url,
              u.rank as author_rank, u.role as author_role,
              coalesce((select ps.win_rate from public.player_stats ps where ps.profile_id = u.id), 0)::int as author_win_rate,
              (select count(*)::int from public.post_likes l where l.post_id = p.id) as likes,
              (select count(*)::int from public.post_reposts r where r.post_id = p.id) as reposts,
              (select count(*)::int from public.post_comments c where c.post_id = p.id) as comments_count,
              exists(select 1 from public.post_likes l where l.post_id = p.id and l.user_id = $1) as liked,
              exists(select 1 from public.saved_posts s where s.post_id = p.id and s.user_id = $1) as saved,
              exists(select 1 from public.post_reposts r where r.post_id = p.id and r.user_id = $1) as reposted,
              coalesce((select json_agg(json_build_object(
                'id', c.id, 'author', cp.username, 'text', c.body,
                'createdAt', extract(epoch from c.created_at) * 1000
              ) order by c.created_at asc)
                from public.post_comments c
                join public.profiles cp on cp.id = c.author_id
                where c.post_id = p.id), '[]'::json) as comments
       from feed_rows p join public.profiles u on u.id = p.author_id
       where not exists(select 1 from public.blocks b
         where (b.blocker_id = $1 and b.blocked_id = p.author_id)
            or (b.blocker_id = p.author_id and b.blocked_id = $1))
         and not exists(select 1 from public.archived_posts a
           where a.user_id = $1 and a.post_id = p.id)
         and not exists(select 1 from public.blocks b
           where p.reposter_id is not null
             and ((b.blocker_id = $1 and b.blocked_id = p.reposter_id)
               or (b.blocker_id = p.reposter_id and b.blocked_id = $1)))
       order by p.created_at desc limit 100`,
      [request.user!.id],
    );
    response.json({ posts: result.rows });
  }));

  app.post("/api/posts", requireAuth, asyncRoute(async (request, response) => {
    const parsed = z.object({
      kind: postKindSchema,
      caption: z.string().trim().min(1).max(280),
      rank: rankSchema,
      role: roleSchema,
      mediaUrl: z.string().url().max(2048).optional(),
      mediaKind: z.enum(["image", "video"]).optional(),
      hero: z.string().trim().max(60).optional(),
      buildItems: z.string().trim().max(180).optional(),
      location: z.string().trim().min(1).max(80).optional(),
      emoji: z.string().trim().min(1).max(16).optional(),
      collaborators: z.array(z.string().trim().min(2).max(30).regex(/^[a-zA-Z0-9_.]+$/)).max(5).default([]),
      commentsEnabled: z.boolean().default(true),
    }).safeParse(request.body);
    if (!parsed.success || !isValidMediaUrl(parsed.data?.mediaUrl)) {
      response.status(400).json({ error: "Publication invalide. Les médias doivent utiliser une URL HTTPS hébergée." });
      return;
    }
    if (Boolean(parsed.data.mediaUrl) !== Boolean(parsed.data.mediaKind)) {
      response.status(400).json({ error: "Fournissez à la fois l’URL et le type du média." });
      return;
    }
    if (parsed.data.kind === "Build" && (!parsed.data.hero || !parsed.data.buildItems)) {
      response.status(400).json({ error: "Un build doit préciser le héros et son équipement." });
      return;
    }
    if (parsed.data.kind === "Vidéo" && parsed.data.mediaKind !== "video") {
      response.status(400).json({ error: "Une publication vidéo doit contenir une vidéo hébergée." });
      return;
    }
    if (parsed.data.kind === "Moment" && parsed.data.mediaKind !== "image") {
      response.status(400).json({ error: "Un moment doit contenir une image hébergée." });
      return;
    }
    const collaborators = parsed.data.collaborators.map((username) => username.toLowerCase());
    if (new Set(collaborators).size !== collaborators.length) {
      response.status(400).json({ error: "Chaque collaborateur ne peut être ajouté qu’une seule fois." });
      return;
    }
    if (collaborators.length) {
      const collaboratorProfiles = await pool.query<{ username: string }>(
        `select username from public.profiles
         where username = any($1::text[]) and id <> $2`,
        [collaborators, request.user!.id],
      );
      if (collaboratorProfiles.rows.length !== collaborators.length) {
        response.status(400).json({ error: "Un ou plusieurs collaborateurs sont introuvables." });
        return;
      }
    }
    const result = await pool.query(
      `insert into public.posts (
         author_id, kind, caption, rank, role, media_url, media_kind, hero, build_items,
         location, emoji, collaborators, comments_enabled
       )
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       returning id, created_at`,
      [
        request.user!.id, parsed.data.kind, parsed.data.caption, parsed.data.rank, parsed.data.role,
        parsed.data.mediaUrl ?? null, parsed.data.mediaKind ?? null,
        parsed.data.hero ?? null, parsed.data.buildItems ?? null,
        parsed.data.location ?? null, parsed.data.emoji ?? null, collaborators,
        parsed.data.commentsEnabled,
      ],
    );
    response.status(201).json({ post: result.rows[0] });
  }));

  app.delete("/api/posts/:id", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    const result = await pool.query(
      "delete from public.posts where id = $1 and author_id = $2 returning id",
      [id, request.user!.id],
    );
    if (!result.rows.length) {
      response.status(404).json({ error: "Publication introuvable ou vous ne pouvez pas la supprimer." });
      return;
    }
    response.json({ deleted: true });
  }));

  app.post("/api/posts/:id/archive", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    const result = await pool.query(
      `insert into public.archived_posts (user_id, post_id)
       select $1, p.id from public.posts p where p.id = $2 and p.author_id = $1
       on conflict (user_id, post_id) do nothing
       returning post_id`,
      [request.user!.id, id],
    );
    if (!result.rows.length) {
      const ownedPost = await pool.query(
        "select 1 from public.posts where id = $1 and author_id = $2",
        [id, request.user!.id],
      );
      if (!ownedPost.rows.length) {
        response.status(404).json({ error: "Publication introuvable ou vous ne pouvez pas l’archiver." });
        return;
      }
    }
    response.json({ archived: true });
  }));

  app.delete("/api/posts/:id/archive", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    await pool.query(
      `delete from public.archived_posts a
       using public.posts p
       where a.user_id = $1 and a.post_id = p.id and p.id = $2 and p.author_id = $1`,
      [request.user!.id, id],
    );
    response.status(204).end();
  }));

  app.post("/api/posts/:id/like", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    await toggleRelation("post_likes", request.user!.id, id, "post_id");
    response.json({ liked: await relationExists("post_likes", request.user!.id, id, "post_id") });
  }));

  app.post("/api/posts/:id/save", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    await toggleRelation("saved_posts", request.user!.id, id, "post_id");
    response.json({ saved: await relationExists("saved_posts", request.user!.id, id, "post_id") });
  }));

  app.post("/api/posts/:id/repost", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    await toggleRelation("post_reposts", request.user!.id, id, "post_id");
    response.json({ reposted: await relationExists("post_reposts", request.user!.id, id, "post_id") });
  }));

  app.get("/api/posts/:id/comments", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    const result = await pool.query(
      `select c.id, c.body as text, c.created_at, p.username as author
       from public.post_comments c join public.profiles p on p.id = c.author_id
       where c.post_id = $1 order by c.created_at asc limit 200`,
      [id],
    );
    response.json({ comments: result.rows });
  }));

  app.post("/api/posts/:id/comments", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    const post = await pool.query<{ comments_enabled: boolean }>(
      "select comments_enabled from public.posts where id = $1",
      [id],
    );
    if (!post.rows.length) {
      response.status(404).json({ error: "Publication introuvable." });
      return;
    }
    if (!post.rows[0].comments_enabled) {
      response.status(403).json({ error: "Les commentaires sont fermés pour cette publication." });
      return;
    }
    const parsed = z.object({ text: z.string().trim().min(1).max(500) }).safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: "Un commentaire doit contenir de 1 à 500 caractères." });
      return;
    }
    const result = await pool.query(
      `insert into public.post_comments (post_id, author_id, body)
       values ($1, $2, $3) returning id, body as text, created_at`,
      [id, request.user!.id, parsed.data.text],
    );
    response.status(201).json({ comment: result.rows[0] });
  }));

  app.post("/api/follows/:id", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    await toggleRelation("follows", request.user!.id, id, "followed_id", "follower_id");
    response.json({
      following: await relationExists("follows", request.user!.id, id, "followed_id", "follower_id"),
    });
  }));

  app.get("/api/stories", requireAuth, asyncRoute(async (request, response) => {
    const result = await pool.query(
      `select s.id, s.author_id, p.username as author_name, p.avatar_url as author_avatar,
              s.media_url, s.created_at, s.expires_at
       from public.stories s join public.profiles p on p.id = s.author_id
       where s.expires_at > now()
         and (s.author_id = $1 or exists(select 1 from public.follows f
           where f.follower_id = $1 and f.followed_id = s.author_id))
         and not exists(select 1 from public.blocks b
           where (b.blocker_id = $1 and b.blocked_id = s.author_id)
              or (b.blocker_id = s.author_id and b.blocked_id = $1))
       order by s.created_at desc`,
      [request.user!.id],
    );
    response.json({ stories: result.rows });
  }));

  app.post("/api/stories", requireAuth, asyncRoute(async (request, response) => {
    const parsed = z.object({ mediaUrl: z.string().url().max(2048) }).safeParse(request.body);
    if (!parsed.success || !isValidMediaUrl(parsed.data?.mediaUrl)) {
      response.status(400).json({ error: "La story doit utiliser une URL HTTPS hébergée." });
      return;
    }
    const result = await pool.query(
      `insert into public.stories (author_id, media_url, expires_at)
       values ($1, $2, now() + interval '24 hours')
       returning id, author_id, media_url, created_at, expires_at`,
      [request.user!.id, parsed.data.mediaUrl],
    );
    response.status(201).json({ story: result.rows[0] });
  }));

  app.post("/api/blocks/:id", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    const result = await pool.query(
      `insert into public.blocks (blocker_id, blocked_id)
       select $1, id from public.profiles where id = $2 and id <> $1
       on conflict do nothing returning blocked_id`,
      [request.user!.id, id],
    );
    if (!result.rowCount) {
      response.status(404).json({ error: "Compte introuvable ou action invalide." });
      return;
    }
    response.status(201).json({ blocked: true });
  }));

  app.delete("/api/blocks/:id", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    await pool.query("delete from public.blocks where blocker_id = $1 and blocked_id = $2", [
      request.user!.id, id,
    ]);
    response.status(204).end();
  }));

  app.get("/api/blocks", requireAuth, asyncRoute(async (request, response) => {
    const result = await pool.query(
      `select p.id, p.username, p.rank, p.role, p.avatar_url, p.status
       from public.blocks b join public.profiles p on p.id = b.blocked_id
       where b.blocker_id = $1 order by b.created_at desc`,
      [request.user!.id],
    );
    response.json({ blocks: result.rows });
  }));

  app.post("/api/reports", requireAuth, asyncRoute(async (request, response) => {
    const parsed = z.object({
      targetUserId: z.string().uuid().optional(),
      postId: z.string().uuid().optional(),
      reason: reportReasonSchema,
      details: z.string().max(1000).default(""),
    }).refine((value) => Number(Boolean(value.targetUserId)) + Number(Boolean(value.postId)) === 1)
      .safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: "Signalement invalide." });
      return;
    }
    const result = await pool.query(
      `insert into public.reports (reporter_id, target_user_id, post_id, reason, details)
       values ($1, $2, $3, $4, $5) returning id, created_at`,
      [
        request.user!.id, parsed.data.targetUserId ?? null, parsed.data.postId ?? null,
        parsed.data.reason, parsed.data.details,
      ],
    );
    response.status(201).json({ report: result.rows[0] });
  }));

  app.get("/api/teams", requireAuth, asyncRoute(async (request, response) => {
    const result = await pool.query(
      `select t.id, t.name, t.description, t.rank, t.role_needed, t.created_at,
              owner.username as owner_username,
              count(tm.user_id)::int as member_count,
              exists(select 1 from public.team_members mine
                where mine.team_id = t.id and mine.user_id = $1) as joined
       from public.teams t
       join public.profiles owner on owner.id = t.owner_id
       left join public.team_members tm on tm.team_id = t.id
       where not exists(select 1 from public.blocks b
         where (b.blocker_id = $1 and b.blocked_id = t.owner_id)
            or (b.blocker_id = t.owner_id and b.blocked_id = $1))
       group by t.id, owner.username
       order by t.created_at desc limit 100`,
      [request.user!.id],
    );
    response.json({ teams: result.rows });
  }));

  app.post("/api/teams", requireAuth, asyncRoute(async (request, response) => {
    const parsed = z.object({
      name: z.string().trim().min(2).max(50),
      description: z.string().trim().max(280).default(""),
      rank: rankSchema.nullable().optional(),
      roleNeeded: roleSchema.nullable().optional(),
    }).safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: "Équipe invalide." });
      return;
    }

    const client = await pool.connect();
    try {
      await client.query("begin");
      const team = await client.query(
        `insert into public.teams (owner_id, name, description, rank, role_needed)
         values ($1, $2, $3, $4, $5) returning id, name, description, rank, role_needed, created_at`,
        [request.user!.id, parsed.data.name, parsed.data.description, parsed.data.rank ?? null, parsed.data.roleNeeded ?? null],
      );
      await client.query(
        "insert into public.team_members (team_id, user_id) values ($1, $2)",
        [team.rows[0].id, request.user!.id],
      );
      await client.query("commit");
      response.status(201).json({ team: { ...team.rows[0], owner_username: request.user!.username, member_count: 1, joined: true } });
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }));

  app.post("/api/teams/:id/join", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    const result = await pool.query(
      `insert into public.team_members (team_id, user_id)
       select t.id, $2 from public.teams t
       where t.id = $1
         and not exists(select 1 from public.blocks b
           where (b.blocker_id = $2 and b.blocked_id = t.owner_id)
              or (b.blocker_id = t.owner_id and b.blocked_id = $2))
       on conflict do nothing returning team_id`,
      [id, request.user!.id],
    );
    if (!result.rowCount) {
      const existing = await pool.query("select 1 from public.teams where id = $1", [id]);
      if (!existing.rowCount) {
        response.status(404).json({ error: "Équipe introuvable." });
        return;
      }
    }
    response.status(201).json({ joined: true });
  }));

  app.delete("/api/teams/:id/join", requireAuth, asyncRoute(async (request, response) => {
    const id = uuidParam(request);
    await pool.query(
      `delete from public.team_members tm
       using public.teams t
       where tm.team_id = t.id and tm.team_id = $1
         and tm.user_id = $2 and t.owner_id <> $2`,
      [id, request.user!.id],
    );
    response.status(204).end();
  }));

  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    if (error instanceof Error && "code" in error && error.code === "23505") {
      response.status(409).json({ error: "Ce nom d’utilisateur est déjà utilisé." });
      return;
    }
    if (error instanceof Error && "code" in error && error.code === "23503") {
      response.status(404).json({ error: "La ressource demandée n’existe plus." });
      return;
    }
    if (error instanceof Error && error.name === "ZodError") {
      response.status(400).json({ error: "Données invalides." });
      return;
    }
    console.error("Erreur API NEXUS :", error instanceof Error ? error.message : "Erreur inconnue.");
    response.status(500).json({ error: "Une erreur serveur est survenue." });
  });

  return app;
}

async function toggleRelation(
  table: "post_likes" | "saved_posts" | "post_reposts" | "follows",
  userId: string,
  targetId: string,
  targetColumn: "post_id" | "followed_id",
  userColumn = "user_id",
) {
  const existing = await relationExists(table, userId, targetId, targetColumn, userColumn);
  if (existing) {
    await pool.query(
      `delete from public.${table} where ${userColumn} = $1 and ${targetColumn} = $2`,
      [userId, targetId],
    );
  } else {
    await pool.query(
      `insert into public.${table} (${userColumn}, ${targetColumn})
       values ($1, $2) on conflict do nothing`,
      [userId, targetId],
    );
  }
}

async function relationExists(
  table: "post_likes" | "saved_posts" | "post_reposts" | "follows",
  userId: string,
  targetId: string,
  targetColumn: "post_id" | "followed_id",
  userColumn = "user_id",
) {
  const result = await pool.query(
    `select 1 from public.${table} where ${userColumn} = $1 and ${targetColumn} = $2`,
    [userId, targetId],
  );
  return result.rowCount !== 0;
}
