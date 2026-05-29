import sql from "@/app/api/utils/sql";

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      user_id = "guest",
      distance_miles,
      duration_seconds,
      blocks_claimed,
      xp_earned,
      streets_claimed = [],
    } = body;

    if (
      distance_miles == null ||
      duration_seconds == null ||
      blocks_claimed == null
    ) {
      return Response.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    const [run] = await sql`
      INSERT INTO run_history (user_id, distance_miles, duration_seconds, blocks_claimed, xp_earned, streets_claimed)
      VALUES (${user_id}, ${distance_miles}, ${duration_seconds}, ${blocks_claimed}, ${xp_earned}, ${streets_claimed})
      RETURNING *
    `;
    return Response.json({ run });
  } catch (err) {
    console.error("POST /api/runs error:", err);
    return Response.json({ error: "Failed to save run" }, { status: 500 });
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get("user_id") || "guest";
    const limit = parseInt(searchParams.get("limit") || "20", 10);

    const runs = await sql`
      SELECT * FROM run_history
      WHERE user_id = ${user_id}
      ORDER BY ran_at DESC
      LIMIT ${limit}
    `;
    return Response.json({ runs });
  } catch (err) {
    console.error("GET /api/runs error:", err);
    return Response.json({ error: "Failed to fetch runs" }, { status: 500 });
  }
}
