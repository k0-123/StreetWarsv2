import sql from "@/app/api/utils/sql";

// GET /api/sw-runs?user_id=uuid&limit=30   — user run history
// GET /api/sw-runs?ghost=1&city=jaipur     — ghost runs (last 24h, other users)
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("user_id");
    const ghost = searchParams.get("ghost") === "1";
    const city = searchParams.get("city") || "jaipur";
    const limit = parseInt(searchParams.get("limit") || "20", 10);

    if (ghost) {
      // Ghost runs: other runners' routes from last 24h (no exact positions)
      const rows = await sql`
        SELECT id, user_color, ended_at, route, distance_miles
        FROM sw_runs
        WHERE city = ${city}
          AND ended_at >= NOW() - INTERVAL '24 hours'
          AND user_id != ${userId || "00000000-0000-0000-0000-000000000000"}
          AND jsonb_array_length(route) > 2
        ORDER BY ended_at DESC
        LIMIT 20
      `;
      return Response.json({ runs: rows });
    }

    if (!userId)
      return Response.json({ error: "user_id required" }, { status: 400 });

    const runs = await sql`
      SELECT id, started_at, ended_at, distance_miles, duration_seconds,
             blocks_claimed, blocks_conquered, blocks_defended,
             cell_ids_claimed, cell_ids_conquered, xp_earned
      FROM sw_runs
      WHERE user_id = ${userId}
      ORDER BY ended_at DESC
      LIMIT ${limit}
    `;
    return Response.json({ runs });
  } catch (err) {
    console.error("GET /api/sw-runs:", err);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}
