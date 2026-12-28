/** Ready-made assignments with standard instructions. Browser-safe. */
export type AssignmentPreset = {
  id: string;
  label: string;
  category: "content" | "ads" | "storefront" | "whatsapp_crm" | "setup" | "reporting";
  instructions: string[];
};

export const ASSIGNMENT_PRESETS: AssignmentPreset[] = [
  { id: "social_posts", label: "Create social media posts", category: "content", instructions: [
    "Read the client's brief and brand colours before starting.",
    "Prepare the posts with a clear caption and call to action.",
    "Use only the client's real products, prices and contact details.",
    "Upload the finished posts to this task and move it to review.",
  ] },
  { id: "store_listings", label: "Update store listings", category: "storefront", instructions: [
    "Check every listing has a clear photo, name, price and description.",
    "Fix spelling and missing details; do not change prices without approval.",
    "Add new products the client has sent.",
    "Post a short list of what you changed, then move to review.",
  ] },
  { id: "ads_campaign", label: "Run an ads campaign", category: "ads", instructions: [
    "Confirm the budget and target audience in the brief.",
    "Prepare the ad images and text for approval before spending.",
    "Launch only after the admin approves.",
    "Share a screenshot of the live campaign as proof.",
  ] },
  { id: "customer_replies", label: "Reply to customer messages", category: "whatsapp_crm", instructions: [
    "Reply politely within working hours using the client's tone.",
    "Never promise discounts or delivery dates that are not confirmed.",
    "Record new leads and orders for the client.",
    "Post a daily summary of conversations handled.",
  ] },
  { id: "account_setup", label: "Set up client account", category: "setup", instructions: [
    "Complete the business profile with the client's correct details.",
    "Connect the channels the client has approved.",
    "Test that everything works before marking ready.",
    "List anything still missing from the client.",
  ] },
  { id: "weekly_report", label: "Weekly results report", category: "reporting", instructions: [
    "Collect this week's numbers: posts, reach, leads and sales.",
    "Write three short points: what worked, what didn't, next steps.",
    "Attach screenshots as proof.",
  ] },
];

/** Combine standard instructions with any custom ones into the text the worker sees. */
export function buildInstructions(preset: AssignmentPreset, custom: string) {
  const std = preset.instructions.map((s, i) => `${i + 1}. ${s}`).join("\n");
  const extra = custom.trim();
  return `STANDARD INSTRUCTIONS\n${std}${extra ? `\n\nEXTRA INSTRUCTIONS\n${extra}` : ""}`;
}
