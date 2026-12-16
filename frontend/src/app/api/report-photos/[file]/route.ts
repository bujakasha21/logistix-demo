import { apiFetch, getSession } from "@/lib/session";
import { serveImage } from "@/lib/uploads";

/** Evidence is served only to whoever uploaded it, the other end of that conversation and the admin */
export async function GET(_: Request, ctx: RouteContext<"/api/report-photos/[file]">) {
  const { file } = await ctx.params;
  const session = await getSession();
  if (!session) return new Response(null, { status: 404 });
  // The uploader sees it before the message is sent; everyone else only once it is in a conversation of theirs
  if (!file.startsWith(`${session.user.id}-`)) {
    const allowed = await apiFetch(`/report-photos/${encodeURIComponent(file)}`).then(
      () => true,
      () => false,
    );
    if (!allowed) return new Response(null, { status: 404 });
  }
  return serveImage("reports", file, true);
}
