import { servePage } from "@/lib/watercolor/site";

export const dynamic = "force-static";
// Button order follows the stay's online-requests switch in /admin.
export const revalidate = 300;
export const GET = servePage("/cozycottage");
