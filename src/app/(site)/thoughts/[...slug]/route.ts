import { guestPaths, servePage } from "@/lib/watercolor/site";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return guestPaths
    .filter((path) => path.startsWith("/thoughts/"))
    .map((path) => ({ slug: path.split("/").slice(2) }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string[] }> },
) {
  const { slug } = await params;
  return servePage("/thoughts/" + slug.join("/"))();
}
