export const ALLERGENS: Record<string, RegExp> = {
  Milk: /milk|whey|butter|ghee|casein|lactose/i, Wheat: /wheat|maida|gluten|barley|rye/i,
  Peanut: /peanut|groundnut/i, "Tree nuts": /almond|cashew|walnut|pistachio|hazelnut/i,
  Soy: /soy/i, Egg: /\begg/i, Fish: /fish/i, Sesame: /sesame|gingelly/i,
};
export function loadAllergies(): string[] {
  try { return JSON.parse(localStorage.getItem("allergies") || "[]"); } catch { return []; }
}
export const findAllergens = (text: string, mine: string[]) => mine.filter((a) => ALLERGENS[a]?.test(text));
