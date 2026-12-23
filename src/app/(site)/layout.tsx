import "../../../public/watercolor/shell.css";
import Script from "next/script";
import { header, footer } from "@/lib/watercolor/shell";

// The booking UI, maps and forms share the printed navigation with the
// editorial pages. Only these two checked-in fragments are inserted as HTML.
export const revalidate = 300;

export default function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="guest-service interior flex flex-col min-h-screen">
      <div dangerouslySetInnerHTML={{ __html: header }} />
      <main id="page" className="flex-grow">
        {children}
      </main>
      <div dangerouslySetInnerHTML={{ __html: footer }} />
      <Script src="/watercolor/stats.js" />
      <Script src="/watercolor/venue.js" />
    </div>
  );
}
