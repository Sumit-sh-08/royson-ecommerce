export const site = {
  name: "ROYSON",
  legalName: "Royson",
  tagline: "Premium menswear, tailored with restraint.",
  description: "Suits, shirts, pants, chinos, blazers and coats for men. A restrained editorial shopping experience, powered by Shopify headless commerce.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  email: "care@royson.example",
  phone: "+91 00000 00000",
} as const;

/** Only these collections may ever surface on the storefront. */
export const APPROVED_COLLECTIONS = [
  "suits", "formal-shirts", "casual-shirts", "pants",
  "chinos", "blazers", "coats-outerwear",
] as const;
export type ApprovedCollection = (typeof APPROVED_COLLECTIONS)[number];

export const CATEGORIES: { slug: ApprovedCollection; label: string; blurb: string; image: string }[] = [
  { slug: "suits", label: "Suits", blurb: "Two-piece tailoring for business and occasion.", image: "1519085360753-af0119f7cbe7" },
  { slug: "formal-shirts", label: "Formal Shirts", blurb: "Crisp cottons for the working week.", image: "1596755094514-f87e34085b2c" },
  { slug: "casual-shirts", label: "Casual Shirts", blurb: "Relaxed shirting, refined.", image: "1602810318383-e386cc2a3ccf" },
  { slug: "pants", label: "Pants", blurb: "Tailored pants, cut clean.", image: "1473966968600-fa801b869a1a" },
  { slug: "chinos", label: "Chinos", blurb: "Everyday cotton twill chinos.", image: "1594938298603-c8148c4dae35" },
  { slug: "blazers", label: "Blazers", blurb: "Unstructured and tailored blazers.", image: "1507679799987-c73779587ccf" },
  { slug: "coats-outerwear", label: "Coats & Outerwear", blurb: "Overcoats for colder months.", image: "1520975954732-35dd22299614" },
];
export const img = (id: string, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;
