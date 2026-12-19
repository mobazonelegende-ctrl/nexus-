import type { Player, Post } from "../context/NexusContext";

export function getWeeklyLeaderboard(
  players: Player[],
  posts: Post[],
  blockedPlayers: ReadonlySet<string>,
  limit = 3,
): Player[] {
  const monday = new Date();
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weekStart = monday.getTime();
  const postCounts = new Map<string, number>();
  const candidates = new Map(players.map((player) => [player.id, player]));

  for (const post of posts) {
    if (post.createdAtEpoch === undefined || post.createdAtEpoch < weekStart) continue;
    const authorId = post.author.id;
    postCounts.set(authorId, (postCounts.get(authorId) ?? 0) + 1);
    if (!candidates.has(authorId)) candidates.set(authorId, post.author);
  }

  return [...candidates.values()]
    .filter((player) => !blockedPlayers.has(player.id))
    .map((player) => {
      const scoreFromPosts = (postCounts.get(player.id) ?? 0) * 10;
      const weeklyScore = player.weeklyScore === undefined && scoreFromPosts === 0
        ? undefined
        : (player.weeklyScore ?? 0) + scoreFromPosts;
      return { ...player, weeklyScore };
    })
    .sort((left, right) => (right.weeklyScore ?? right.winRate) - (left.weeklyScore ?? left.winRate))
    .slice(0, limit);
}
