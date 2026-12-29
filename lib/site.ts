export const site = {
  name: "ROYSON",
  legalName: "Royson",
  tagline: "Premium menswear, tailored with restraint.",
  description: "Suits, shirts, pants, chinos, blazers and coats for men. A restrained editorial shopping experience, powered by Shopify headless commerce.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
} as const;

/** Only these collections may ever surface on the storefront. */
export const APPROVED_COLLECTIONS = [
  "suits", "formal-shirts", "casual-shirts", "pants",
  "chinos", "blazers", "coats-outerwear",
] as const;
export type ApprovedCollection = (typeof APPROVED_COLLECTIONS)[number];

export const CATEGORIES: { slug: ApprovedCollection; label: string; blurb: string; image?: string }[] = [
  { slug: "suits", label: "Suits", blurb: "Two-piece tailoring for business and occasion." },
  { slug: "formal-shirts", label: "Formal Shirts", blurb: "Crisp cottons for the working week." },
  { slug: "casual-shirts", label: "Casual Shirts", blurb: "Relaxed shirting, refined." },
  { slug: "pants", label: "Pants", blurb: "Tailored pants, cut clean." },
  { slug: "chinos", label: "Chinos", blurb: "Everyday cotton twill chinos." },
  { slug: "blazers", label: "Blazers", blurb: "Unstructured and tailored blazers." },
  { slug: "coats-outerwear", label: "Coats & Outerwear", blurb: "Overcoats for colder months." },
];
export const img = (id: string, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;
