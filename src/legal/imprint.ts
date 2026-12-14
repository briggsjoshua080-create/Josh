import type { LegalPage } from "./types";

/**
 * Impressum nach § 5 DDG (the DDG replaced the TMG in May 2024). The owner's
 * details come from facts.ts; nothing here is invented.
 */
export const imprint: LegalPage = {
  de: {
    title: "Impressum",
    sections: [
      {
        heading: "Anbieter (§ 5 DDG)",
        paragraphs: ["{name}", "{address}", "{business}"],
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
        heading: "Verantwortlich für Inhalte (§ 18 Abs. 2 MStV)",
        paragraphs: ["{name}, Anschrift wie oben."],
      },
      {
        heading: "Streitbeilegung",
        paragraphs: [
          "Die EU-Plattform zur Online-Streitbeilegung gibt es nicht mehr. Ich bin nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.",
        ],
      },
    ],
  },
  en: {
    title: "Legal notice",
    sections: [
      {
        heading: "Provider (§ 5 DDG)",
        paragraphs: ["{name}", "{address}", "{business}"],
      },
      {
        heading: "Contact",
        paragraphs: ["Email: {email}", "Phone: {phone}"],
      },
      {
        heading: "VAT",
        paragraphs: ["{vat}"],
      },
      {
        heading: "Responsible for content (§ 18 (2) MStV)",
        paragraphs: ["{name}, address as above."],
      },
      {
        heading: "Dispute resolution",
        paragraphs: [
          "The EU online dispute resolution platform has been discontinued. I am neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration board.",
        ],
      },
    ],
  },
};
