import fashion from "@/assets/dashboard-fashion.jpg";
import beauty from "@/assets/dashboard-beauty.jpg";
import food from "@/assets/dashboard-food.jpg";
import restaurant from "@/assets/dashboard-restaurant.jpg";
import electronics from "@/assets/dashboard-electronics.jpg";
import home from "@/assets/dashboard-home.jpg";
import health from "@/assets/dashboard-health.jpg";
import automotive from "@/assets/dashboard-automotive.jpg";
import agriculture from "@/assets/dashboard-agriculture.jpg";
import education from "@/assets/dashboard-education.jpg";
import professional from "@/assets/dashboard-professional.jpg";
import general from "@/assets/dashboard-general.jpg";

const images = {
  fashion: { src: fashion, alt: "Fashion designer working in a tailoring studio" },
  beauty: { src: beauty, alt: "Beauty professional arranging skincare products" },
  food: { src: food, alt: "Fresh produce and groceries in a food shop" },
  restaurant: { src: restaurant, alt: "Freshly prepared meals in a restaurant kitchen" },
  electronics: { src: electronics, alt: "Phones and electronics in a repair shop" },
  home: { src: home, alt: "Furniture and décor in a home showroom" },
  health: { src: health, alt: "Pharmacist working in a healthcare business" },
  automotive: { src: automotive, alt: "Mechanic servicing a car in an automotive workshop" },
  agriculture: { src: agriculture, alt: "Farmer harvesting fresh produce" },
  education: { src: education, alt: "Teacher leading a training class" },
  professional: { src: professional, alt: "Business professionals working together" },
  general: { src: general, alt: "Bright, organised business workspace" },
};

const industryImages: Record<string, keyof typeof images> = {
  "clothing & fashion": "fashion",
  "beauty & cosmetics": "beauty",
  "food & groceries": "food",
  "restaurants & catering": "restaurant",
  "electronics & phones": "electronics",
  "home & living": "home",
  "health & pharmacy": "health",
  automotive: "automotive",
  agriculture: "agriculture",
  "education & training": "education",
  "professional services": "professional",
  other: "general",
};

/** Shared by dashboard banners and empty content previews; no account data is fetched here. */
export function businessImagery(businessType?: string | null) {
  const type = (businessType ?? "").trim().toLowerCase();
  const exact = industryImages[type];
  if (exact) return images[exact];
  const aliases: [keyof typeof images, RegExp][] = [
    ["restaurant", /restaurant|catering|kitchen|eatery|cafe|café|chop bar/],
    ["food", /food|grocer|bakery|baker|drink|juice|snack|supermarket/],
    ["beauty", /beauty|cosmetic|salon|skincare|hair|barber|spa\b/],
    ["automotive", /auto|car\b|cars\b|vehicle|motor|garage/],
    ["health", /health|pharma|clinic|medical|hospital|dental/],
    ["electronics", /electronic|phone|computer|ict\b|tech|software/],
    ["agriculture", /agricultur|farm|crop|livestock/],
    ["education", /education|training|school|teach|tutor|academy/],
    ["home", /home|furniture|décor|decor|household|interior/],
    ["fashion", /fashion|cloth|tailor|apparel|boutique|wear|kente|shoe|accessor|fashion design/],
    ["professional", /professional|consult|accounting|legal|finance|agency|services/],
  ];
  const match = aliases.find(([, pattern]) => pattern.test(type));
  return images[match?.[0] ?? "general"];
}