import sql from "@/app/api/utils/sql";

// GET /api/blocks?city=jaipur          — all blocks (map render)
// GET /api/blocks?owner_id=uuid        — user's blocks
// GET /api/blocks?cell_ids=a,b,c       — specific cells
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const city = searchParams.get("city") || "jaipur";
    const ownerId = searchParams.get("owner_id");
    const cellIdsParam = searchParams.get("cell_ids");

    if (cellIdsParam) {
      const ids = cellIdsParam.split(",").filter(Boolean);
      if (ids.length === 0) return Response.json({ blocks: [] });
      const blocks = await sql`
        SELECT b.*, bnt.id AS bounty_id, bnt.xp_reward AS bounty_reward,
               bnt.placed_by_username AS bounty_placer
        FROM blocks b
        LEFT JOIN bounties bnt ON bnt.cell_id = b.cell_id AND bnt.claimed = false AND bnt.expires_at > NOW()
        WHERE b.cell_id = ANY(${ids})
      `;
      return Response.json({ blocks });
    }

    if (ownerId) {
      const blocks = await sql`
        SELECT * FROM blocks WHERE owner_id = ${ownerId} ORDER BY claimed_at DESC
      `;
      return Response.json({ blocks });
    }

    // All blocks for city (for map render)
    const blocks = await sql`
      SELECT b.cell_id, b.owner_color, b.owner_username, b.block_level,
             b.is_landmark, b.landmark_name, b.lat_center, b.lng_center,
             bnt.xp_reward AS bounty_reward
      FROM blocks b
      LEFT JOIN bounties bnt ON bnt.cell_id = b.cell_id AND bnt.claimed = false AND bnt.expires_at > NOW()
      WHERE b.city = ${city}
      ORDER BY b.claimed_at DESC
    `;
    return Response.json({ blocks });
  } catch (err) {
    console.error("GET /api/blocks error:", err);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}
