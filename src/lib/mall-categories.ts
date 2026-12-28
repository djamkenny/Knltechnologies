/** Public KnL Mall categories. Stores pick one; older stores are inferred from their business type. */
export type MallCategory = "food" | "fashion" | "home-style" | "services";

export interface MallCategoryInfo {
  key: MallCategory;
  label: string;
  blurb: string;
  /** What the listing "category" field means for this kind of business. */
  sectionLabel: string;
  keywords: string[];
}

export const mallCategories: MallCategoryInfo[] = [
  { key: "food", label: "Food & Drinks", blurb: "Restaurants, food brands, bakeries and drinks", sectionLabel: "Menu section", keywords: ["food", "restaurant", "kitchen", "bakery", "cafe", "drink", "juice", "catering", "chop", "eatery", "snack"] },
  { key: "fashion", label: "Fashion & Design", blurb: "Fashion designers, clothing and accessories", sectionLabel: "Collection", keywords: ["fashion", "cloth", "wear", "design", "tailor", "boutique", "apparel", "kente", "shoe", "bag"] },
  { key: "home-style", label: "Home & Style", blurb: "Home goods, décor and everyday essentials", sectionLabel: "Category", keywords: ["home", "decor", "furniture", "style", "household", "supermarket"] },
  { key: "services", label: "Services & Tech", blurb: "Auto, ICT, health and professional services", sectionLabel: "Category", keywords: [] },
];

export function isMallCategory(v: string | null | undefined): v is MallCategory {
  return mallCategories.some((c) => c.key === v);
}

export function categoryOf(store: { mall_category?: string | null; business_type?: string | null }): MallCategory {
  if (isMallCategory(store.mall_category)) return store.mall_category;
  const t = (store.business_type ?? "").toLowerCase();
  return mallCategories.find((c) => c.keywords.some((k) => t.includes(k)))?.key ?? "services";
}

export function categoryInfo(key: MallCategory): MallCategoryInfo {
  return mallCategories.find((c) => c.key === key)!;
}
