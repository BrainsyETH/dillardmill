import { servePage } from "@/lib/watercolor/site";

export const dynamic = "force-static";
// Nightly rates come from /admin.
export const revalidate = 300;
export const GET = servePage("/cozycottage");
