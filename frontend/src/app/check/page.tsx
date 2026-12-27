"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { ALLERGENS, findAllergens, loadAllergies } from "@/lib/allergy";
import type { BarcodeLookupResult } from "@/types";

export default function CheckPage() {
  const [mine, setMine] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [res, setRes] = useState<BarcodeLookupResult | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => setMine(loadAllergies()), []);
  const toggle = (a: string) => {
    const next = mine.includes(a) ? mine.filter((x) => x !== a) : [...mine, a];
    setMine(next);
    try { localStorage.setItem("allergies", JSON.stringify(next)); } catch {}
  };
  const look = async (c: string) => {
    setMsg("Looking up…"); setRes(null);
    try { setRes(await api.lookupBarcode(c)); setMsg(""); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Lookup failed. Try again."); }
  };
  const readPhoto = async (file?: File) => {
    if (!file) return;
    const Detector = (window as any).BarcodeDetector;
    if (!Detector) return setMsg("This browser can't read barcodes. Type the number below.");
    const found = await new Detector().detect(await createImageBitmap(file));
    if (!found[0]) return setMsg("No barcode found. Take a closer, sharper photo.");
    setCode(found[0].rawValue); look(found[0].rawValue);
  };
  const hits = res?.found ? findAllergens(`${res.ingredients_text} ${res.allergens}`, mine) : [];
  const n = (res?.nutriments ?? {}) as Record<string, number>;
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <header className="rounded-3xl bg-forest-900 p-8 text-white">
        <h1 className="text-4xl font-extrabold">Check before you eat</h1>
        <p className="mt-2 text-forest-100">Scan a barcode and see warnings that matter to you.</p>
        <label className="mt-5 inline-block cursor-pointer rounded-xl bg-sun-400 px-5 py-3 font-bold text-forest-950">
          Photograph barcode
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => readPhoto(e.target.files?.[0])} />
        </label>
      </header>
      <div className="flex gap-2">
        <input aria-label="Barcode number" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Barcode number" className="min-w-0 flex-1 rounded-xl border-2 border-forest-200 px-4 py-2 text-slate-900" />
        <button className="btn-primary" onClick={() => look(code)}>Look up</button>
      </div>
      <fieldset>
        <legend className="mb-2 font-bold">My allergies (saved on this device)</legend>
        <div className="flex flex-wrap gap-2">
          {Object.keys(ALLERGENS).map((a) => (
            <button key={a} aria-pressed={mine.includes(a)} onClick={() => toggle(a)} className={`rounded-full border-2 px-4 py-1.5 text-sm font-semibold ${mine.includes(a) ? "border-emerald-600 bg-emerald-600 text-white" : "border-forest-200"}`}>{a}</button>
          ))}
        </div>
      </fieldset>
      <p role="status">{msg || (res && !res.found ? res.notice : "")}</p>
      {res?.found && (
        <section className="space-y-3 rounded-2xl border-2 border-forest-200 p-5">
          <h2 className="text-2xl font-bold">{res.product_name} <span className="text-base font-normal">{res.brands}</span></h2>
          {hits.length > 0 && <p role="alert" className="rounded-xl bg-rose-600 p-3 font-bold text-white">Contains your allergen: {hits.join(", ")}</p>}
          {!res.ingredients_text && <p>No ingredient list on record. Check the pack for allergens.</p>}
          <p>Sugars {n["sugars_100g"] ?? "?"} g, saturated fat {n["saturated-fat_100g"] ?? "?"} g, sodium {n["sodium_100g"] ?? "?"} g per 100 g</p>
          <p className="text-sm">{res.ingredients_text}</p>
          <p className="text-xs">{res.notice}</p>
        </section>
      )}
    </main>
  );
}
