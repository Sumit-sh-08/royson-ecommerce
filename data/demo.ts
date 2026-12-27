import type { Product } from "@/types/commerce";
import { img } from "@/lib/site";

// Original demo catalogue — approved men's categories only. Replaced by live
// Shopify data automatically when SHOPIFY_* env vars are configured.
const U = (id: string, alt: string) => ({ url: img(id, 1000), alt });
interface Seed { title: string; handle: string; category: string; fit: string; fabric: string; occasion: string; price: number; compareAt: number; images: string[]; colors: string[] }
const SEED: Seed[] = [];
function p(title: string, handle: string, category: string, fit: string, fabric: string, occasion: string, price: number, compareAt: number, images: string[], colors: string[], desc: string) {
  SEED.push({ title, handle, category, fit, fabric, occasion, price, compareAt, images, colors });
  descs.push(desc);
}
const descs: string[] = [];

p("Charcoal Single-Breasted Suit", "charcoal-single-breasted-suit", "suits", "Slim Fit", "Wool blend", "Business Wear", 18999, 24999, ["1507679799987-c73779587ccf", "1519085360753-af0119f7cbe7", "1480429370139-e0132c086e2a"], ["Charcoal", "Navy"], "A clean two-button silhouette with natural shoulders and a tapered pant. Half-canvassed construction.");
p("Navy Two-Piece Suit", "navy-two-piece-suit", "suits", "Tailored Fit", "Wool blend", "Wedding Wear", 21999, 0, ["1594938298603-c8148c4dae35", "1507679799987-c73779587ccf", "1617137968427-85924c800a22"], ["Navy", "Charcoal"], "Versatile navy tailoring that moves from boardroom to evening with a change of shirt.");
p("Sandstone Linen Suit", "sandstone-linen-suit", "suits", "Relaxed Fit", "Linen blend", "Smart Casual", 16999, 19999, ["1520975954732-35dd22299614", "1488161628813-04466f872be2", "1552374196-c4e7ffc6e126"], ["Sand", "White"], "Unstructured shoulders and breathable weave for warmer months.");
p("White Poplin Formal Shirt", "white-poplin-formal-shirt", "formal-shirts", "Slim Fit", "Cotton poplin", "Business Wear", 3499, 4499, ["1596755094514-f87e34085b2c", "1602810318383-e386cc2a3ccf", "1516257984-b1b4d707412e"], ["White", "Blue"], "Single-needle stitching, mother-of-pearl buttons, a collar that holds its roll all day.");
p("Sky Oxford Formal Shirt", "sky-oxford-formal-shirt", "formal-shirts", "Regular Fit", "Oxford cotton", "Business Wear", 3299, 0, ["1516257984-b1b4d707412e", "1596755094514-f87e34085b2c", "1602810318383-e386cc2a3ccf"], ["Blue", "White"], "A softened button-down in breathable oxford weave.");
p("Ecru Casual Shirt", "ecru-casual-shirt", "casual-shirts", "Relaxed Fit", "Cotton-linen", "Smart Casual", 2999, 3999, ["1602810318383-e386cc2a3ccf", "1520975954732-35dd22299614", "1552374196-c4e7ffc6e126"], ["Ecru", "Olive"], "Garment-washed for softness, cut relaxed through the body with a straight hem.");
p("Olive Overshirt Jacket", "olive-overshirt-jacket", "casual-shirts", "Relaxed Fit", "Cotton twill", "Everyday Essentials", 4999, 0, ["1551028719-00167b16eac5", "1520975954732-35dd22299614", "1488161628813-04466f872be2"], ["Olive", "Charcoal"], "Part shirt, part jacket — a layering piece in sturdy cotton twill.");
p("Charcoal Tailored Pants", "charcoal-tailored-pants", "pants", "Slim Fit", "Wool blend", "Business Wear", 5999, 7499, ["1473966968600-fa801b869a1a", "1594938298603-c8148c4dae35", "1594938298603-c8148c4dae35"], ["Charcoal", "Navy"], "Flat-front, tapered leg, half-lined to the knee with an extended waistband.");
p("Pleated Formal Pants", "pleated-formal-pants", "pants", "Tailored Fit", "Crepe wool", "Formal Wear", 6499, 0, ["1594938298603-c8148c4dae35", "1473966968600-fa801b869a1a", "1507679799987-c73779587ccf"], ["Black", "Charcoal"], "Single pleat, cropped taper, finished with horn-effect buttons.");
p("Stone Cotton Chino", "stone-cotton-chino", "chinos", "Slim Fit", "Cotton twill", "Smart Casual", 3999, 4999, ["1473966968600-fa801b869a1a", "1519085360753-af0119f7cbe7", "1520975954732-35dd22299614"], ["Stone", "Navy", "Olive"], "Stretch cotton twill with a tapered, ankle-skimming hem.");
p("Tan Chino — Relaxed", "tan-chino-relaxed", "chinos", "Relaxed Fit", "Cotton", "Evening Wear", 4199, 0, ["1594938298603-c8148c4dae35", "1602810318383-e386cc2a3ccf", "1488161628813-04466f872be2"], ["Tan", "Stone"], "Relaxed through the thigh, finished slightly cropped.");
p("Midnight Unstructured Blazer", "midnight-unstructured-blazer", "blazers", "Slim Fit", "Wool-linen", "Evening Wear", 13999, 17999, ["1507679799987-c73779587ccf", "1519085360753-af0119f7cbe7", "1507003211169-0a1dd7228f2d"], ["Navy", "Charcoal"], "No shoulder padding, patch pockets, natural roll to the lapel.");
p("Check Tailored Blazer", "check-tailored-blazer", "blazers", "Tailored Fit", "Wool blend", "Business Wear", 12999, 0, ["1519085360753-af0119f7cbe7", "1594938298603-c8148c4dae35", "1617137968427-85924c800a22"], ["Grey", "Navy"], "Subtle glen check with a half-canvas chest and hand-finished collar.");
p("Camel Overcoat", "camel-overcoat", "coats-outerwear", "Tailored Fit", "Wool blend", "Formal Wear", 19999, 25999, ["1520975954732-35dd22299614", "1488161628813-04466f872be2", "1552374196-c4e7ffc6e126"], ["Camel", "Charcoal"], "Single-breasted, knee-length, finished with genuine horn buttons.");
p("Charcoal Chesterfield Coat", "charcoal-chesterfield-coat", "coats-outerwear", "Regular Fit", "Wool", "Business Wear", 21999, 0, ["1488161628813-04466f872be2", "1520975954732-35dd22299614", "1507003211169-0a1dd7228f2d"], ["Charcoal", "Black"], "A sharper take on the classic coat — velvet collar, concealed placket.");
p("Stone Trench Coat", "stone-trench-coat", "coats-outerwear", "Regular Fit", "Cotton gabardine", "Smart Casual", 15999, 18999, ["1552374196-c4e7ffc6e126", "1520975954732-35dd22299614", "1492562080023-ab3db95bfbce"], ["Stone", "Camel"], "Belted waist, storm flap and horn-effect buckles in bonded gabardine.");
p("Ivory Dinner Jacket", "ivory-dinner-jacket", "blazers", "Tailored Fit", "Wool-mohair", "Wedding Wear", 17999, 0, ["1507679799987-c73779587ccf", "1480429370139-e0132c086e2a", "1552058544-f2b08422138a"], ["Ivory", "Black"], "Shawl collar in grosgrain for black-tie evenings.");
p("Pinstripe Formal Shirt", "pinstripe-formal-shirt", "formal-shirts", "Tailored Fit", "Cotton poplin", "Wedding Wear", 3799, 0, ["1596755094514-f87e34085b2c", "1516257984-b1b4d707412e", "1602810318383-e386cc2a3ccf"], ["White", "Blue"], "Fine pinstripe on crisp poplin with a semi-spread collar.");
p("Olive Linen Casual Shirt", "olive-linen-casual-shirt", "casual-shirts", "Regular Fit", "Linen", "Everyday Essentials", 3499, 4299, ["1602810318383-e386cc2a3ccf", "1552374196-c4e7ffc6e126", "1520975954732-35dd22299614"], ["Olive", "White", "Sand"], "Breathable European flax linen, garment washed for a broken-in feel.");

const SIZE_SET: Record<string, string[]> = {
  suits: ["46", "48", "50", "52", "54"],
  formal_shirts: ["38", "40", "42", "44", "46"],
};
const sizesFor = (cat: string) =>
  cat.includes("shirt") ? (SIZE_SET.formal_shirts) : ["28", "30", "32", "34", "36"].includes(cat) ? [] : cat === "suits" || cat === "blazers" || cat === "coats-outerwear" ? SIZE_SET.suits : ["30", "32", "34", "36", "38"];

export const demoProducts: Product[] = SEED.map((s, i) => {
  const sizes = sizesFor(s.category);
  const variants = s.colors.flatMap((color) =>
    sizes.map((size, si) => ({
      id: `${s.handle}-${color.toLowerCase()}-${size}`,
      title: `${color} / ${size}`, size, color,
      price: s.price, compareAtPrice: s.compareAt || undefined,
      available: !(si === sizes.length - 1 && i % 3 === 0),
      image: undefined,
    }))
  );
  return {
    id: s.handle, handle: s.handle, title: s.title, description: descs[i] || "",
    category: s.category, tags: [s.occasion, s.fit], fit: s.fit, fabric: s.fabric, occasion: s.occasion,
    images: [...new Set(s.images)].map((id, k) => U(id, `${s.title} — view ${k + 1}`)),
    variants, price: s.price, compareAtPrice: s.compareAt || undefined,
    available: variants.some((v) => v.available),
    createdAt: new Date(Date.now() - i * 86400000 * 3).toISOString(),
    bestselling: i < 5,
  } as unknown as Product;
});
export const OCCASIONS = ["Business Wear", "Formal Wear", "Wedding Wear", "Smart Casual", "Everyday Essentials", "Evening Wear"];
