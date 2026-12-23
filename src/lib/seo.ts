import { Metadata } from "next";

export const siteConfig = {
  name: "Pine Valley at Dillard Mill",
  description:
    "Vintage trailers, a cozy cottage, and room to gather beside Dillard Mill in the Missouri Ozarks.",
  // The address that serves this app. The Squarespace storefront on the apex
  // domain does not serve these pages, so links, previews and the guest-form
  // security check all use this host. When the domain moves to this app,
  // change this one line to https://dillardmill.com.
  url: "https://app.dillardmill.com",
  ogImage: "/images/property/819922e5ba54.webp",
  keywords: [
    "Missouri lodging",
    "Dillard Mill",
    "Mark Twain National Forest",
    "Missouri camping",
    "Airstream rental Missouri",
    "Missouri vacation rental",
    "outdoor lodging Missouri",
    "Missouri event venue",
    "glamping Missouri",
    "Missouri retreats",
    "Ozarks lodging",
    "Missouri getaway",
  ],
};

export function generateSEOMetadata(
  overrides: Partial<Metadata> = {},
): Metadata {
  return {
    metadataBase: new URL(siteConfig.url),
    title: siteConfig.name,
    description: siteConfig.description,
    keywords: siteConfig.keywords,
    authors: [{ name: "Pine Valley" }],
    creator: "Pine Valley",
    publisher: "Pine Valley",
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      url: siteConfig.url,
      title: siteConfig.name,
      description: siteConfig.description,
      siteName: siteConfig.name,
      images: [
        {
          url: siteConfig.ogImage,
          alt: siteConfig.name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: siteConfig.name,
      description: siteConfig.description,
      images: [siteConfig.ogImage],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    icons: {
      icon: "/icon.png",
    },
    ...overrides,
  };
}

// Structured Data for Local Business
export function generateLocalBusinessStructuredData() {
  return {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    name: "Pine Valley at Dillard Mill",
    image: `${siteConfig.url}${siteConfig.ogImage}`,
    "@id": siteConfig.url,
    url: siteConfig.url,
    telephone: "+1-314-843-4321",
    priceRange: "$$",
    address: {
      "@type": "PostalAddress",
      streetAddress: "126 Dillard Mill Road",
      addressLocality: "Davisville",
      addressRegion: "MO",
      postalCode: "65456",
      addressCountry: "US",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 37.7241,
      longitude: -91.2061,
    },
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      opens: "00:00",
      closes: "23:59",
    },
    sameAs: [
      "https://www.instagram.com/pinevalleydm",
      "https://www.facebook.com/pinevalleydm",
      "https://www.airbnb.com/rooms/44360355",
    ],
    amenityFeature: [
      {
        "@type": "LocationFeatureSpecification",
        name: "Parking",
        value: true,
      },
      {
        "@type": "LocationFeatureSpecification",
        name: "WiFi",
        value: true,
      },
      {
        "@type": "LocationFeatureSpecification",
        name: "Pet Friendly",
        value: true,
      },
    ],
  };
}

// Structured Data for Camping Ground (alternative/additional schema)
export function generateCampgroundStructuredData() {
  return {
    "@context": "https://schema.org",
    "@type": "Campground",
    name: "Pine Valley at Dillard Mill",
    description: siteConfig.description,
    image: `${siteConfig.url}${siteConfig.ogImage}`,
    url: siteConfig.url,
    telephone: "+1-314-843-4321",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Davisville",
      addressRegion: "MO",
      postalCode: "65456",
      addressCountry: "US",
    },
    amenityFeature: [
      "Glamping",
      "Airstream Rentals",
      "Event Space",
      "Hiking Trails",
      "Outdoor Activities",
    ],
  };
}
