import { serveImage } from "@/lib/uploads";

export async function GET(_: Request, ctx: RouteContext<"/api/request-photos/[file]">) {
  return serveImage("requests", (await ctx.params).file);
}
