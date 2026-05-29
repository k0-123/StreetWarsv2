import sql from "@/app/api/utils/sql";

// GET /api/users?city=jaipur&limit=50  — leaderboard
// GET /api/users?username=foo           — check uniqueness
// GET /api/users?id=uuid                — single user
// GET /api/users?active=true&city=...   — users active in last 5 min (rival dots)
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const username = searchParams.get("username");
    const city = searchParams.get("city") || "jaipur";
    const limit = Math.min(
      parseInt(searchParams.get("limit") || "50", 10),
      100,
    );
    const weekly = searchParams.get("weekly") === "1";
    const active = searchParams.get("active") === "true";

    if (id) {
      const [user] = await sql`
        SELECT u.*,
          l.title AS landmark_title, l.name AS landmark_name_owned
        FROM sw_users u
        LEFT JOIN landmarks l ON l.owner_id = u.id
        WHERE u.id = ${id}
        LIMIT 1
      `;
      if (!user)
        return Response.json({ error: "User not found" }, { status: 404 });
      return Response.json({ user });
    }

    if (username) {
      const [exists] = await sql`
        SELECT id FROM sw_users WHERE lower(username) = lower(${username}) LIMIT 1
      `;
      return Response.json({ available: !exists });
    }

    // username_exact — for sign-in flow
    const usernameExact = searchParams.get("username_exact");
    if (usernameExact) {
      const [user] = await sql`
        SELECT * FROM sw_users WHERE lower(username) = lower(${usernameExact}) LIMIT 1
      `;
      if (!user) return Response.json({ error: "Not found" }, { status: 404 });
      return Response.json({ user });
    }

    // Active users in last 5 minutes (for live rival dots feature)
    if (active) {
      const rows = await sql`
        SELECT id, username, territory_color, last_lat, last_lng, last_active_at
        FROM sw_users
        WHERE city = ${city}
          AND last_active_at >= NOW() - INTERVAL '5 minutes'
          AND last_lat IS NOT NULL
          AND last_lng IS NOT NULL
        ORDER BY last_active_at DESC
        LIMIT 10
      `;
      return Response.json({ users: rows });
    }

    if (weekly) {
      // Weekly leaderboard: sum blocks from runs in last 7 days
      const rows = await sql`
        SELECT u.id, u.username, u.display_name, u.territory_color, u.color_name,
               u.total_blocks, u.sw_level, u.total_xp,
               COALESCE(SUM(r.blocks_claimed + r.blocks_conquered), 0)::int AS weekly_blocks,
               COALESCE(SUM(r.distance_miles), 0)::float AS weekly_miles
        FROM sw_users u
        LEFT JOIN sw_runs r ON r.user_id = u.id
          AND r.ended_at >= NOW() - INTERVAL '7 days'
        WHERE u.city = ${city}
        GROUP BY u.id
        ORDER BY weekly_blocks DESC
        LIMIT ${limit}
      `;
      return Response.json({ users: rows });
    }

    // All-time leaderboard
    const users = await sql`
      SELECT u.id, u.username, u.display_name, u.territory_color, u.color_name,
             u.total_blocks, u.total_miles, u.total_runs, u.total_xp, u.sw_level,
             l.title AS landmark_title
      FROM sw_users u
      LEFT JOIN landmarks l ON l.owner_id = u.id
      WHERE u.city = ${city}
      ORDER BY u.total_blocks DESC
      LIMIT ${limit}
    `;
    return Response.json({ users });
  } catch (err) {
    console.error("GET /api/users error:", err);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}

// POST /api/users — create new user
export async function POST(request) {
  try {
    const body = await request.json();
    const {
      username,
      display_name,
      territory_color = "#2563EB",
      color_name = "Cobalt",
      phone,
      city = "unknown",
    } = body;

    if (!username || !display_name) {
      return Response.json(
        { error: "username and display_name required" },
        { status: 400 },
      );
    }

    // Check uniqueness
    const [existing] = await sql`
      SELECT id FROM sw_users WHERE lower(username) = lower(${username}) LIMIT 1
    `;
    if (existing) {
      return Response.json(
        { error: "Username already taken" },
        { status: 409 },
      );
    }

    const [user] = await sql`
      INSERT INTO sw_users (username, display_name, territory_color, color_name, phone, city)
      VALUES (${username.toLowerCase()}, ${display_name}, ${territory_color}, ${color_name}, ${phone || null}, ${city})
      RETURNING *
    `;
    return Response.json({ user }, { status: 201 });
  } catch (err) {
    console.error("POST /api/users error:", err);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}

// PATCH /api/users — update user fields
export async function PATCH(request) {
  try {
    const body = await request.json();
    const { id, ...fields } = body;
    if (!id) return Response.json({ error: "id required" }, { status: 400 });

    const allowed = [
      "display_name",
      "territory_color",
      "color_name",
      "expo_push_token",
      "last_active_at",
      "crew_id",
      "last_lat",
      "last_lng",
    ];
    const setClauses = [];
    const values = [];

    for (const key of allowed) {
      if (fields[key] !== undefined) {
        setClauses.push(`${key} = $${values.length + 1}`);
        values.push(fields[key]);
      }
    }

    if (setClauses.length === 0) {
      return Response.json(
        { error: "No valid fields to update" },
        { status: 400 },
      );
    }

    values.push(id);
    const queryStr = `UPDATE sw_users SET ${setClauses.join(", ")}, last_active_at = NOW() WHERE id = $${values.length} RETURNING *`;
    const rows = await sql(queryStr, values);
    return Response.json({ user: rows[0] });
  } catch (err) {
    console.error("PATCH /api/users error:", err);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}
