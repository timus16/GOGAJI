export const DISPLAY_PRICES = {
  standard: "₹101",
  yantra: "₹199",
} as const;

export const SUBSCRIPTION_DISPLAY_PLANS = [
  {
    id: "sadhaka_monthly",
    name: "Sādhaka",
    price: "₹199/mo",
    wallpapers: 15,
    readings: 30,
    highlights: [
      "15 HD AI wallpapers / month",
      "30 AI Jyotiṣa readings / month",
      "Saved gallery & share links",
    ],
  },
  {
    id: "pro_monthly",
    name: "Jyotiṣa Pro",
    price: "₹499/mo",
    wallpapers: 35,
    readings: 80,
    highlights: [
      "35 HD AI wallpapers / month",
      "80 AI Jyotiṣa readings / month",
      "Family profiles & priority queue",
    ],
  },
  {
    id: "sadhaka_yearly",
    name: "Sādhaka Annual",
    price: "₹1,799/yr",
    wallpapers: 15,
    readings: 30,
    highlights: [
      "Everything in Sādhaka (save 25%)",
      "Effective ₹150/mo billed yearly",
      "Guaranteed 50%+ unit margin",
    ],
  },
] as const;
