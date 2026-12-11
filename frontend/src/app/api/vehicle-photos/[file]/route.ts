import { serveImage } from "@/lib/uploads";

export async function GET(_: Request, ctx: RouteContext<"/api/vehicle-photos/[file]">) {
  return serveImage("vehicles", (await ctx.params).file);
}
