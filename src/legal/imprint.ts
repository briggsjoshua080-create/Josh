import type { LegalPage } from "./types";

/**
 * Impressum nach § 5 DDG. The owner's details come from owner.ts; a line whose
 * fact is still empty is simply not shown (see facts.ts resolveDoc).
 */
export const imprint: LegalPage = {
  de: {
    title: "Impressum",
    sections: [
      {
        heading: "Anbieter (§ 5 DDG)",
        paragraphs: ["Fakundiae", "Inhaber: {name}", "{address}", "{business}"],
      },
      {
        heading: "Kontakt",
        paragraphs: ["E-Mail: {email}", "Telefon: {phone}"],
      },
      {
        heading: "Umsatzsteuer",
        paragraphs: ["{vat}"],
      },
      {
        heading: "Inhaltlich verantwortlich (§ 18 Abs. 2 MStV)",
        paragraphs: ["{name}, Anschrift wie oben."],
      },
      {
        heading: "Verbraucherstreitbeilegung",
        paragraphs: [
          "Der Anbieter ist weder bereit noch verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.",
        ],
      },
    ],
  },
  en: {
    title: "Legal notice",
    sections: [
      {
        heading: "Provider (§ 5 DDG)",
        paragraphs: ["Fakundiae", "Proprietor: {name}", "{address}", "{business}"],
      },
      {
        heading: "Contact",
        paragraphs: ["Email: {email}", "Telephone: {phone}"],
      },
      {
        heading: "Value added tax",
        paragraphs: ["{vat}"],
      },
      {
        heading: "Responsible for content (§ 18 (2) MStV)",
        paragraphs: ["{name}, address as above."],
      },
      {
        heading: "Consumer dispute resolution",
        paragraphs: [
          "The Provider is neither willing nor obliged to participate in dispute resolution proceedings before a consumer arbitration board.",
        ],
      },
    ],
  },
};
