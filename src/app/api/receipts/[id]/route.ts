import { canAccessMember, getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { readReceipt } from "@/lib/storage";

/** Serves a receipt to its owner or an admin. Files are never publicly reachable. */
export async function GET(_request: Request, ctx: RouteContext<"/api/receipts/[id]">) {
  const me = await getCurrentUser();
  if (!me) return new Response("Not signed in", { status: 401 });

  const { id } = await ctx.params;
  const attachment = await db.attachment.findUnique({
    where: { id },
    include: { transaction: { select: { userId: true } } },
  });
  if (!attachment || !canAccessMember(me, attachment.transaction.userId)) {
    return new Response("Not found", { status: 404 });
  }

  let bytes: Buffer;
  try {
    bytes = await readReceipt(attachment.storageKey);
  } catch {
    return new Response("The file is missing from the server.", { status: 410 });
  }

  const name = encodeURIComponent(attachment.fileName);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": attachment.mimeType,
      "Content-Length": String(bytes.length),
      "Content-Disposition": `inline; filename*=UTF-8''${name}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
