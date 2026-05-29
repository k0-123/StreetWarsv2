import sql from "@/app/api/utils/sql";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("user_id");
    const limit = parseInt(searchParams.get("limit") || "30", 10);

    if (!userId)
      return Response.json({ error: "user_id required" }, { status: 400 });

    const notifications = await sql`
      SELECT * FROM notifications
      WHERE to_user_id = ${userId}
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    const unreadCount = notifications.filter((n) => !n.read).length;
    return Response.json({ notifications, unread_count: unreadCount });
  } catch (err) {
    console.error("GET /api/notifications:", err);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const body = await request.json();
    const { user_id, notification_id } = body;
    if (!user_id)
      return Response.json({ error: "user_id required" }, { status: 400 });

    if (notification_id) {
      await sql`UPDATE notifications SET read = true WHERE id = ${notification_id} AND to_user_id = ${user_id}`;
    } else {
      // Mark all read
      await sql`UPDATE notifications SET read = true WHERE to_user_id = ${user_id}`;
    }
    return Response.json({ success: true });
  } catch (err) {
    console.error("PATCH /api/notifications:", err);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}
