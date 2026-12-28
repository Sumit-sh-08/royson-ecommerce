// Client-safe shape of the public business contact details shown on the site.
// Values come exclusively from environment configuration; unset fields stay
// null/empty and are never replaced with placeholders.
export type PublicContactInfo = {
  email: string | null;
  phone: string | null;
  whatsappUrl: string | null;
  addressLines: string[];
  hoursLines: string[];
};
