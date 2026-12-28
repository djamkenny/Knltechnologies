/** Video templates users pick before generating a short AI clip. Browser-safe. */
export interface VideoTemplate { id: string; name: string; blurb: string; prompt: string }

export const videoTemplates: VideoTemplate[] = [
  {
    id: "anime_motion",
    name: "Anime motion",
    blurb: "Bold 2D anime look with lively graphic moves — like the KnL promo.",
    prompt: "Flat cel-shaded 2D anime motion graphics, bold outlines, vibrant colours, kinetic transitions and pop-up graphic shapes. No on-screen text.",
  },
  {
    id: "infographic",
    name: "Infographic explainer",
    blurb: "Clean icons, shapes and charts that explain what you sell.",
    prompt: "Clean flat infographic animation, simple icons, charts and shapes animating in, bright modern palette, smooth motion design. No on-screen text.",
  },
  {
    id: "product_showcase",
    name: "Product showcase",
    blurb: "Your product turning in soft studio light.",
    prompt: "Premium product showcase, slow orbiting camera, soft studio lighting, shallow depth of field, polished commercial look. No on-screen text.",
  },
  {
    id: "street_life",
    name: "Everyday Ghana life",
    blurb: "Real people using your product in a lively Ghanaian street or shop.",
    prompt: "Warm lifestyle footage in a lively Ghanaian street or shop, real people enjoying the product, natural daylight, handheld feel. No on-screen text.",
  },
];

export function templateById(id: string | null | undefined): VideoTemplate | undefined {
  return videoTemplates.find((t) => t.id === id);
}
