export const DISPLAY_PRICES = {
  standard: "₹99",
  chart_hd: "₹49",
  yantra: "₹199",
  child_glass: "₹199",
  deity_mantra: "₹199",
  regional_toggle: "₹99",
  regional_pack: "₹299",
  master_engine: "₹999",
  samudrika_report: "₹99",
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
      "Saved gallery, share links & priority support",
    ],
  },
] as const;

export const WALLET_PACK_DISPLAY_LIST = [
  {
    id: "starter_29",
    name: "Quick Ask",
    price: "₹29",
    amountRupees: 29,
    credits: 5,
    perQuestion: "₹5.80 / question",
    tagline: "Try follow-up readings on your chart",
    featured: false,
  },
  {
    id: "sadhaka_49",
    name: "Chart Clarity",
    price: "₹49",
    amountRupees: 49,
    credits: 12,
    perQuestion: "₹4.08 / question",
    tagline: "Best value for career, love & daśā chats",
    featured: true,
  },
  {
    id: "deep_99",
    name: "Deep Jyotiṣa",
    price: "₹99",
    amountRupees: 99,
    credits: 30,
    perQuestion: "₹3.30 / question",
    tagline: "For families & ongoing monthly guidance",
    featured: false,
  },
] as const;

