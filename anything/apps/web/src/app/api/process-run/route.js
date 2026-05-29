import sql from "@/app/api/utils/sql";

const XP_PER_CLAIM = 30;
const XP_PER_CONQUEST = 80;
const XP_PER_DEFEND = 10;
const XP_PER_MILE = 20;

// XP thresholds for level up
const XP_THRESHOLDS = [0, 500, 1500, 3500, 7000, 15000];

function calcLevel(xp) {
  let level = 1;
  for (let i = XP_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= XP_THRESHOLDS[i]) {
      level = i + 1;
      break;
    }
  }
  return Math.min(level, XP_THRESHOLDS.length);
}

function calcBlockLevel(runCount) {
  if (runCount >= 25) return 4; // Fortress
  if (runCount >= 10) return 3; // Stronghold
  if (runCount >= 3) return 2; // Claimed
  return 1; // Explored
}

// POST /api/process-run
export async function POST(request) {
  try {
    const body = await request.json();
    const {
      user_id,
      username,
      user_color,
      cell_ids, // array of cell IDs visited this run
      route, // array of {lat, lng, timestamp}
      distance_miles,
      duration_seconds,
      started_at,
      city = "jaipur",
    } = body;

    if (!user_id || !cell_ids?.length) {
      return Response.json(
        { error: "user_id and cell_ids required" },
        { status: 400 },
      );
    }

    // Fetch current state of all visited cells in one query
    const existingBlocks = await sql`
      SELECT * FROM blocks WHERE cell_id = ANY(${cell_ids})
    `;
    const blockMap = {};
    for (const b of existingBlocks) blockMap[b.cell_id] = b;

    // Fetch bounties on visited cells
    const activeBounties = await sql`
      SELECT * FROM bounties
      WHERE cell_id = ANY(${cell_ids}) AND claimed = false AND expires_at > NOW()
    `;
    const bountyMap = {};
    for (const b of activeBounties) bountyMap[b.cell_id] = b;

    // Fetch landmark info
    const cellLandmarks = await sql`
      SELECT cell_id, name FROM landmarks WHERE cell_id = ANY(${cell_ids})
    `;
    const landmarkMap = {};
    for (const lm of cellLandmarks) landmarkMap[lm.cell_id] = lm.name;

    let claimed = 0,
      conquered = 0,
      defended = 0,
      xp = 0;
    const claimedIds = [],
      conqueredIds = [];
    const notificationsToSend = [];

    // Get cell metadata for new inserts (lat/lng centers embedded in cell_id)
    // cell_id format: "latQ_lngQ" where latQ = floor(lat/LAT_STEP), lngQ = floor(lng/LNG_STEP)
    // LAT_STEP = 0.00135, LNG_STEP = 0.00162
    const LAT_STEP = 0.00135;
    const LNG_STEP = 0.00162;

    for (const cellId of cell_ids) {
      const existing = blockMap[cellId];
      const isLandmark = !!landmarkMap[cellId];
      const landmarkName = landmarkMap[cellId] || null;

      // Derive center coords from cellId
      const [latQ, lngQ] = cellId.split("_").map(Number);
      const latCenter = (latQ + 0.5) * LAT_STEP;
      const lngCenter = (lngQ + 0.5) * LNG_STEP;

      if (!existing) {
        // New claim
        await sql`
          INSERT INTO blocks (cell_id, owner_id, owner_color, owner_username, block_level,
            run_count, city, is_landmark, landmark_name, lat_center, lng_center)
          VALUES (${cellId}, ${user_id}, ${user_color}, ${username}, 1,
            1, ${city}, ${isLandmark}, ${landmarkName}, ${latCenter}, ${lngCenter})
        `;
        claimed++;
        xp += XP_PER_CLAIM;
        claimedIds.push(cellId);

        // Update landmark ownership
        if (isLandmark) {
          await sql`
            UPDATE landmarks SET owner_id = ${user_id}, owner_username = ${username},
              owner_color = ${user_color}
            WHERE cell_id = ${cellId}
          `;
        }
      } else if (existing.owner_id === user_id) {
        // Defend own block
        const newCount = existing.run_count + 1;
        const newLevel = calcBlockLevel(newCount);
        await sql`
          UPDATE blocks SET run_count = ${newCount}, block_level = ${newLevel},
            last_defended_at = NOW()
          WHERE cell_id = ${cellId}
        `;
        defended++;
        xp += XP_PER_DEFEND;
      } else {
        // Potential conquest — must run through block `block_level` times in one run
        // We check how many times this cell appeared in cell_ids (visit count this run)
        const visitCount = cell_ids.filter((c) => c === cellId).length;
        if (visitCount >= existing.block_level) {
          // Conquest!
          await sql`
            UPDATE blocks SET owner_id = ${user_id}, owner_color = ${user_color},
              owner_username = ${username}, run_count = 1, block_level = 1,
              claimed_at = NOW(), last_defended_at = NOW()
            WHERE cell_id = ${cellId}
          `;
          conquered++;
          xp += XP_PER_CONQUEST;
          conqueredIds.push(cellId);

          // Queue notification for previous owner
          if (existing.owner_id) {
            notificationsToSend.push({
              to_user_id: existing.owner_id,
              from_user_id: user_id,
              from_username: username,
              from_color: user_color,
              type: "conquered",
              cell_id: cellId,
              landmark_name: landmarkName,
              message: landmarkName
                ? `⚔️ ${username} conquered your ${landmarkName}!`
                : `⚔️ ${username} stole your block on ${cellId}!`,
            });
          }

          // Update landmark ownership
          if (isLandmark) {
            await sql`
              UPDATE landmarks SET owner_id = ${user_id}, owner_username = ${username},
                owner_color = ${user_color}
              WHERE cell_id = ${cellId}
            `;
          }
        }
      }

      // Handle bounty payouts
      const bounty = bountyMap[cellId];
      if (
        (bounty &&
          bounty.placed_by_user_id !== user_id &&
          claimedIds.includes(cellId)) ||
        conqueredIds.includes(cellId)
      ) {
        await sql`
          UPDATE bounties SET claimed = true, claimed_by_id = ${user_id}
          WHERE id = ${bounty.id}
        `;
        xp += bounty.xp_reward;
        // Notify bounty placer
        notificationsToSend.push({
          to_user_id: bounty.placed_by_user_id,
          from_user_id: user_id,
          from_username: username,
          from_color: user_color,
          type: "bounty",
          cell_id: cellId,
          landmark_name: null,
          message: `⚡ ${username} claimed your bounty on block ${cellId}!`,
        });
      }
    }

    // Add mileage XP
    xp += Math.round(distance_miles * XP_PER_MILE);

    // Insert notifications
    if (notificationsToSend.length > 0) {
      for (const n of notificationsToSend) {
        await sql`
          INSERT INTO notifications (to_user_id, from_user_id, from_username, from_color, type, cell_id, landmark_name, message)
          VALUES (${n.to_user_id}, ${n.from_user_id}, ${n.from_username}, ${n.from_color},
            ${n.type}, ${n.cell_id}, ${n.landmark_name}, ${n.message})
        `;
      }
    }

    // Fetch push tokens for notified users and fire them (Expo Push Service — free)
    if (notificationsToSend.length > 0) {
      const notifUserIds = [
        ...new Set(notificationsToSend.map((n) => n.to_user_id)),
      ];
      const tokenRows = await sql`
        SELECT expo_push_token FROM sw_users WHERE id = ANY(${notifUserIds}) AND expo_push_token IS NOT NULL
      `;
      const pushMessages = [];
      for (const notif of notificationsToSend) {
        const tokenRow = tokenRows.find((t) => t.expo_push_token);
        if (tokenRow?.expo_push_token) {
          pushMessages.push({
            to: tokenRow.expo_push_token,
            title: "StreetWars ⚔️",
            body: notif.message,
            data: { type: notif.type, cell_id: notif.cell_id },
          });
        }
      }
      if (pushMessages.length > 0) {
        fetch("https://exp.host/--/api/v2/push/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pushMessages),
        }).catch(console.error); // fire and forget
      }
    }

    // Insert run record
    const [run] = await sql`
      INSERT INTO sw_runs (user_id, username, user_color, started_at, ended_at,
        distance_miles, duration_seconds, blocks_claimed, blocks_conquered,
        blocks_defended, cell_ids_claimed, cell_ids_conquered, xp_earned, route, city)
      VALUES (${user_id}, ${username}, ${user_color},
        ${started_at || new Date(Date.now() - duration_seconds * 1000).toISOString()},
        NOW(), ${distance_miles}, ${duration_seconds}, ${claimed}, ${conquered},
        ${defended}, ${claimedIds}, ${conqueredIds}, ${xp},
        ${JSON.stringify(route || [])}, ${city})
      RETURNING id
    `;

    // Update user stats
    const [userRow] =
      await sql`SELECT total_xp FROM sw_users WHERE id = ${user_id}`;
    const newTotalXp = (userRow?.total_xp || 0) + xp;
    const newLevel = calcLevel(newTotalXp);

    await sql`
      UPDATE sw_users SET
        total_blocks = total_blocks + ${claimed + conquered},
        total_miles = total_miles + ${distance_miles},
        total_runs = total_runs + 1,
        total_xp = ${newTotalXp},
        sw_level = ${newLevel},
        last_active_at = NOW()
      WHERE id = ${user_id}
    `;

    // Update crew weekly blocks if user has a crew
    const [crewRow] =
      await sql`SELECT crew_id FROM sw_users WHERE id = ${user_id}`;
    if (crewRow?.crew_id) {
      await sql`
        UPDATE crews SET
          total_blocks = total_blocks + ${claimed + conquered},
          weekly_blocks = weekly_blocks + ${claimed + conquered}
        WHERE id = ${crewRow.crew_id}
      `;
    }

    return Response.json({
      run_id: run.id,
      blocks_claimed: claimed,
      blocks_conquered: conquered,
      blocks_defended: defended,
      xp_earned: xp,
      new_level: newLevel,
      new_total_xp: newTotalXp,
    });
  } catch (err) {
    console.error("POST /api/process-run error:", err);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}
