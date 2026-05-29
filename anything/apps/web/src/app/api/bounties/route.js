import sql from "@/app/api/utils/sql";

const BOUNTY_COST = 50;
const BOUNTY_REWARD = 150;

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const city = searchParams.get("city") || "jaipur";

    const bounties = await sql`
      SELECT b.*, u.territory_color AS placer_color
      FROM bounties b
      LEFT JOIN sw_users u ON u.id = b.placed_by_user_id
      WHERE b.claimed = false AND b.expires_at > NOW()
      ORDER BY b.created_at DESC
    `;
    return Response.json({ bounties });
  } catch (err) {
    console.error("GET /api/bounties:", err);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { user_id, cell_id } = body;
    if (!user_id || !cell_id)
      return Response.json(
        { error: "user_id and cell_id required" },
        { status: 400 },
      );

    // Deduct XP from user
    const [user] =
      await sql`SELECT total_xp FROM sw_users WHERE id = ${user_id}`;
    if (!user || user.total_xp < BOUNTY_COST) {
      return Response.json({ error: "Not enough XP" }, { status: 400 });
    }
    const [username_row] =
      await sql`SELECT username FROM sw_users WHERE id = ${user_id}`;
    await sql`UPDATE sw_users SET total_xp = total_xp - ${BOUNTY_COST} WHERE id = ${user_id}`;

    const [bounty] = await sql`
      INSERT INTO bounties (cell_id, placed_by_user_id, placed_by_username, xp_cost, xp_reward)
      VALUES (${cell_id}, ${user_id}, ${username_row?.username || "unknown"}, ${BOUNTY_COST}, ${BOUNTY_REWARD})
      RETURNING *
    `;
    return Response.json({ bounty }, { status: 201 });
  } catch (err) {
    console.error("POST /api/bounties:", err);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}
