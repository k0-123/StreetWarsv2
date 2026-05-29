import sql from "@/app/api/utils/sql";

function generateCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const city = searchParams.get("city") || "jaipur";
    const inviteCode = searchParams.get("invite_code");
    const crewId = searchParams.get("id");

    if (inviteCode) {
      const [crew] =
        await sql`SELECT * FROM crews WHERE invite_code = ${inviteCode.toUpperCase()} LIMIT 1`;
      if (!crew)
        return Response.json({ error: "Invalid invite code" }, { status: 404 });
      const members = await sql`
        SELECT id, username, display_name, territory_color, total_blocks FROM sw_users
        WHERE id = ANY(${crew.member_ids})
        ORDER BY total_blocks DESC
      `;
      return Response.json({ crew, members });
    }

    if (crewId) {
      const [crew] =
        await sql`SELECT * FROM crews WHERE id = ${crewId} LIMIT 1`;
      if (!crew)
        return Response.json({ error: "Crew not found" }, { status: 404 });
      const members = await sql`
        SELECT id, username, display_name, territory_color, total_blocks, last_active_at FROM sw_users
        WHERE id = ANY(${crew.member_ids})
        ORDER BY total_blocks DESC
      `;
      return Response.json({ crew, members });
    }

    // Crew leaderboard
    const crews = await sql`
      SELECT id, name, tag, color, total_blocks, weekly_blocks,
        array_length(member_ids, 1) AS member_count
      FROM crews WHERE city = ${city}
      ORDER BY total_blocks DESC LIMIT 20
    `;
    return Response.json({ crews });
  } catch (err) {
    console.error("GET /api/crews:", err);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { action, user_id, name, tag, color, crew_id, invite_code } = body;

    if (action === "create") {
      if (!name || !tag || !user_id)
        return Response.json(
          { error: "name, tag, user_id required" },
          { status: 400 },
        );
      let code = generateCode();
      // ensure uniqueness
      let tries = 0;
      while (tries < 5) {
        const [ex] =
          await sql`SELECT id FROM crews WHERE invite_code = ${code} LIMIT 1`;
        if (!ex) break;
        code = generateCode();
        tries++;
      }
      const [crew] = await sql`
        INSERT INTO crews (name, tag, color, leader_id, member_ids, invite_code)
        VALUES (${name}, ${tag.toUpperCase()}, ${color || "#2563EB"}, ${user_id}, ARRAY[${user_id}::uuid], ${code})
        RETURNING *
      `;
      await sql`UPDATE sw_users SET crew_id = ${crew.id} WHERE id = ${user_id}`;
      return Response.json({ crew }, { status: 201 });
    }

    if (action === "join") {
      const code = invite_code?.toUpperCase();
      if (!code || !user_id)
        return Response.json(
          { error: "invite_code and user_id required" },
          { status: 400 },
        );
      const [crew] =
        await sql`SELECT * FROM crews WHERE invite_code = ${code} LIMIT 1`;
      if (!crew)
        return Response.json({ error: "Invalid code" }, { status: 404 });
      // Add member
      await sql`
        UPDATE crews SET member_ids = array_append(member_ids, ${user_id}::uuid)
        WHERE id = ${crew.id} AND NOT (${user_id}::uuid = ANY(member_ids))
      `;
      await sql`UPDATE sw_users SET crew_id = ${crew.id} WHERE id = ${user_id}`;
      return Response.json({ crew });
    }

    if (action === "leave") {
      if (!crew_id || !user_id)
        return Response.json(
          { error: "crew_id and user_id required" },
          { status: 400 },
        );
      await sql`
        UPDATE crews SET member_ids = array_remove(member_ids, ${user_id}::uuid)
        WHERE id = ${crew_id}
      `;
      await sql`UPDATE sw_users SET crew_id = NULL WHERE id = ${user_id}`;
      return Response.json({ success: true });
    }

    return Response.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    console.error("POST /api/crews:", err);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}
