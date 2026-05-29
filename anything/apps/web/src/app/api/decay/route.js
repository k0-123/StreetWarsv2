/**
 * Territory Decay — Phase 9
 * Can be called via cron or manually. Degrades blocks not defended in 10 days.
 * Block level -1. If reaches 0, block is deleted (unclaimed).
 * In production, schedule this to run at 2am IST daily using a cron service.
 */
import sql from "@/app/api/utils/sql";

// Secret token to prevent unauthorized runs
const DECAY_SECRET = process.env.DECAY_SECRET || "streetwars-decay-2026";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    if (body.secret !== DECAY_SECRET) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 10);

    // Fetch decaying blocks
    const decaying = await sql`
      SELECT cell_id, block_level, owner_id, owner_username, is_landmark, landmark_name
      FROM blocks
      WHERE last_defended_at < ${cutoff.toISOString()}
        AND block_level > 0
    `;

    if (decaying.length === 0) {
      return Response.json({ message: "No blocks to decay", affected: 0 });
    }

    const toDelete = decaying.filter((b) => b.block_level <= 1);
    const toDegrade = decaying.filter((b) => b.block_level > 1);

    // Delete unclaimed (level 0)
    if (toDelete.length > 0) {
      const deleteIds = toDelete.map((b) => b.cell_id);
      await sql`DELETE FROM blocks WHERE cell_id = ANY(${deleteIds})`;

      // Update user block counts for deleted blocks
      const ownerGroups = {};
      for (const b of toDelete) {
        if (b.owner_id) {
          ownerGroups[b.owner_id] = (ownerGroups[b.owner_id] || 0) + 1;
        }
      }
      for (const [ownerId, count] of Object.entries(ownerGroups)) {
        await sql`
          UPDATE sw_users SET total_blocks = GREATEST(0, total_blocks - ${count})
          WHERE id = ${ownerId}
        `;
      }

      // Clear landmark ownership for deleted blocks
      const landmarkIds = toDelete
        .filter((b) => b.is_landmark)
        .map((b) => b.cell_id);
      if (landmarkIds.length > 0) {
        await sql`
          UPDATE landmarks SET owner_id = NULL, owner_username = NULL, owner_color = NULL
          WHERE cell_id = ANY(${landmarkIds})
        `;
      }
    }

    // Degrade blocks (level - 1)
    if (toDegrade.length > 0) {
      const degradeIds = toDegrade.map((b) => b.cell_id);
      await sql`
        UPDATE blocks SET block_level = block_level - 1
        WHERE cell_id = ANY(${degradeIds})
      `;
    }

    return Response.json({
      message: "Decay complete",
      deleted: toDelete.length,
      degraded: toDegrade.length,
      total_affected: decaying.length,
    });
  } catch (err) {
    console.error("POST /api/decay error:", err);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}

// GET — check how many blocks would decay (dry run)
export async function GET(request) {
  try {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 10);
    const [{ count }] = await sql`
      SELECT COUNT(*)::int AS count FROM blocks
      WHERE last_defended_at < ${cutoff.toISOString()}
    `;
    return Response.json({ would_decay: count, cutoff: cutoff.toISOString() });
  } catch (err) {
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}
