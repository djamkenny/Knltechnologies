export interface SourceField {
  key: string;
  label: string;
  placeholder: string;
  secret?: boolean;
  hint?: string;
}

export interface LeadSource {
  id: string;
  name: string;
  detail: string;
  enabled: boolean;
  fields: SourceField[];
}

export const defaultSources: LeadSource[] = [
  {
    id: "landing",
    name: "Custom Landing Pages / Webhooks",
    detail: "Direct POST from any page or backend",
    enabled: true,
    fields: [
      {
        key: "endpoint",
        label: "Form submission endpoint",
        placeholder: "https://yourdomain.com/api/leads",
        hint: "Where KnL Engine pulls submissions from",
      },
      { key: "secret", label: "Signing secret", placeholder: "whsec_…", secret: true },
    ],
  },
  {
    id: "meta",
    name: "Meta Ads (Facebook / Instagram)",
    detail: "Instant Forms lead sync",
    enabled: true,
    fields: [
      { key: "page_id", label: "Page ID", placeholder: "1029384756" },
      { key: "form_id", label: "Lead form ID", placeholder: "23849172634" },
      { key: "token", label: "Access token", placeholder: "EAAG…", secret: true },
    ],
  },
  {
    id: "linkedin",
    name: "LinkedIn Lead Gen Forms",
    detail: "Sponsored content form submissions",
    enabled: false,
    fields: [
      { key: "account_id", label: "Ad account ID", placeholder: "507386420" },
      { key: "token", label: "OAuth access token", placeholder: "AQV…", secret: true },
    ],
  },
  {
    id: "embed",
    name: "Website Embedded Forms",
    detail: "Typeform · Framer · Webflow",
    enabled: false,
    fields: [
      { key: "provider_form", label: "Form ID / URL", placeholder: "typeform.com/to/AbC123" },
      { key: "api_key", label: "Provider API key", placeholder: "tfp_…", secret: true },
    ],
  },
];


export const bookingProviders = ["Cal.com", "Calendly", "SavvyCal"];
export const espProviders = ["Brevo (Sendinblue)", "Mailchimp", "ConvertKit"];
export const campaigns = ["nurture-sequence-a", "nurture-sequence-b", "product-education-30d"];

export const defaultTier1Template =
  "Hi {{first_name}} — thanks for reaching out about KnL Engine. Based on what you shared I'd like to walk you through a live scoring run. Grab any slot here: {{meeting_link}}";
