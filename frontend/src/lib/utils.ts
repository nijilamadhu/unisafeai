export function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SAMPLE_LABELS = [
  {
    name: "Choco Crunch Digestive Biscuits",
    brand: "Demo Bakery",
    text: `CHOCO CRUNCH DIGESTIVE BISCUITS
Whole Grain Goodness | No Artificial Preservatives
Ingredients: Whole wheat flour (42%), Refined wheat flour, Sugar, Palm oil, Cocoa solids, Invert sugar syrup, Raising agents (INS 500(ii), INS 503(ii)), Emulsifier (E322), Iodised salt, Natural vanilla flavour, Mystery Botanica Extract.
Allergen Information: Contains wheat (gluten) and soy. May contain traces of milk and peanuts.
Nutrition Facts (per 100g)
Serving size: 30 g
Energy: 482 kcal
Protein: 7.5 g
Carbohydrate: 64.0 g
Total Sugars: 21.0 g
Added Sugars: 18.0 g
Total Fat: 21.5 g
Saturated Fat: 9.8 g
Trans Fat: 0.0 g
Dietary Fibre: 4.5 g
Sodium: 340 mg
Barcode: 8901234567890`,
  },
  {
    name: "Sparkling Citrus Refresher",
    brand: "Demo Drinks",
    text: `SPARKLING CITRUS REFRESHER
Zero Added Sugar | Low Calorie Beverage
Ingredients: Carbonated water, Citric acid (E330), Acidity regulator (INS 331), Sweeteners (INS 955, E950), Preservative (INS 211), Antioxidant (INS 300), Beta-carotene (E160a), Natural citrus flavouring.
Allergens: None declared on package.
Nutrition Information per 100ml
Serving size: 250 ml
Energy: 2 kcal
Protein: 0 g
Carbohydrate: 0.4 g
Total Sugars: 0 g
Added Sugars: 0 g
Total Fat: 0 g
Sodium: 28 mg
Barcode: 8909876543210`,
  },
  {
    name: "Spicy Masala Instant Noodles",
    brand: "Demo Kitchen",
    text: `SPICY MASALA INSTANT NOODLES
Source of Protein | Ready in 2 Minutes
Ingredients: Refined wheat flour (Maida), Palm oil, Iodized salt, Thickener (INS 412), Acidity regulators (INS 500(i), INS 501(i)), Humectant (INS 451(i)), Maltodextrin, Yeast extract, Flavour enhancer (E635), Anti-caking agent (INS 551), Turmeric powder.
Contains wheat. May contain milk, soy and mustard.
Nutritional Information (per 100g)
Serving size: 70 g
Energy: 446 kcal
Protein: 8.6 g
Carbohydrate: 61.2 g
Total Sugars: 2.8 g
Total Fat: 18.4 g
Saturated Fat: 8.6 g
Sodium: 1120 mg`,
  },
];
