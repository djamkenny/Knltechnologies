/** Small client-safe label helpers for the affiliate console. */
export { affiliateFormats, platformRules } from "./affiliate";
import { platformRules } from "./affiliate";

export const platformLabelFor = (platform: string) =>
  platformRules.find((p) => p.id === platform)?.label ?? platform;
