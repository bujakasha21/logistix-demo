"use client";

import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { inputClass, labelClass } from "@/components/ui";
import { MAX_PHOTOS, SIZES, type TransportRequest } from "@/lib/requests";

const chip =
  "cursor-pointer rounded-lg border border-transparent bg-navy-50 px-3 py-2.5 text-sm font-medium text-navy-700 hover:text-navy-950 has-[:checked]:border-accent-500 has-[:checked]:text-navy-950 has-[:focus-visible]:border-accent-500";

/** Floor and lift at one end of the route; empty floor = not said */
function Floor({ name, label, floor, elevator }: { name: "pickup" | "dropoff"; label: string; floor: number | null; elevator: boolean | null }) {
  const [value, setValue] = useState(floor === null ? "" : String(floor));
  const upstairs = Number(value) > 0;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor={`${name}_floor`} className={labelClass}>
          {label}
        </label>
        <select id={`${name}_floor`} name={`${name}_floor`} value={value} onChange={(e) => setValue(e.target.value)} className={inputClass}>
          <option value="">Ne znam / nije bitno</option>
          <option value="0">Prizemlje ili kuća</option>
          {Array.from({ length: 15 }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {i + 1}. sprat
            </option>
          ))}
        </select>
      </div>
      {upstairs && (
        <div className="flex gap-2" role="radiogroup" aria-label={`${label}: lift`}>
          {[
            ["yes", "Ima lift"],
            ["no", "Bez lifta"],
          ].map(([v, text]) => (
            <label key={v} className={chip}>
              <input type="radio" name={`${name}_elevator`} value={v} defaultChecked={elevator === (v === "yes")} className="sr-only" />
              {text}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

/** Photos are uploaded right away; their URLs go with the form as hidden fields */
function Photos({ initial }: { initial: string[] }) {
  const [photos, setPhotos] = useState(initial);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const upload = async (files: FileList) => {
    setError("");
    setUploading(true);
    for (const file of Array.from(files).slice(0, MAX_PHOTOS - photos.length)) {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/request-photo", { method: "POST", body });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Slika nije sačuvana.");
        break;
      }
      setPhotos((list) => [...list, data.image]);
    }
    setUploading(false);
    if (input.current) input.current.value = "";
  };

  return (
    <div className="flex flex-col gap-2">
      <p className={labelClass}>
        Fotografije <span className="font-normal text-navy-400">(do {MAX_PHOTOS})</span>
      </p>
      <div className="flex flex-wrap gap-2">
        {photos.map((url) => (
          <div key={url} className="relative size-24 overflow-hidden rounded-xl bg-navy-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="size-full object-cover" />
            <input type="hidden" name="photos" value={url} />
            <button
              type="button"
              onClick={() => setPhotos((list) => list.filter((p) => p !== url))}
              className="absolute top-1 right-1 grid size-6 place-items-center bg-navy-950/70 text-white hover:bg-navy-950"
              aria-label="Ukloni fotografiju"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        ))}
        {photos.length < MAX_PHOTOS && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={uploading}
            className="grid size-24 place-items-center rounded-lg border border-dashed border-navy-200 bg-navy-50 text-navy-400 hover:border-accent-500 disabled:opacity-60"
          >
            <span className="flex flex-col items-center gap-1.5 text-xs font-medium">
              <ImagePlus className="size-6 text-accent-ink" strokeWidth={1.5} aria-hidden />
              {uploading ? "Šaljem…" : "Dodaj"}
            </span>
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => e.target.files?.length && upload(e.target.files)}
      />
      {error && <p className="text-sm text-hot-ink">{error}</p>}
    </div>
  );
}

/** Optional details that help carriers give an exact price */
export function RequestDetails({ request }: { request?: TransportRequest }) {
  return (
    <section className="flex flex-col gap-8 border-t border-navy-100 pt-8">
      <div>
        <h2 className="text-lg font-semibold text-navy-950">Detalji za tačniju cijenu</h2>
        <p className="text-sm text-navy-500">Nije obavezno, ali prevoznici sa ovim brže i tačnije daju cijenu.</p>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className={`mb-3 ${labelClass}`}>Koliko ima stvari?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Object.entries(SIZES).map(([value, label]) => (
            <label key={value} className={chip}>
              <input type="radio" name="size" value={value} defaultChecked={request?.size === value} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-8 sm:grid-cols-2">
        <Floor name="pickup" label="Sprat na utovaru" floor={request?.pickup_floor ?? null} elevator={request?.pickup_elevator ?? null} />
        <Floor name="dropoff" label="Sprat na istovaru" floor={request?.dropoff_floor ?? null} elevator={request?.dropoff_elevator ?? null} />
      </div>

      <div className="grid gap-8 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="weight_kg" className={labelClass}>
            Okvirna težina
          </label>
          <div className="relative">
            <input id="weight_kg" name="weight_kg" inputMode="numeric" placeholder="npr. 500" defaultValue={request?.weight_kg ?? ""} className={`${inputClass} pr-10`} />
            <span className="pointer-events-none absolute right-0 bottom-3 text-sm font-medium text-navy-400">kg</span>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="budget_km" className={labelClass}>
            Tvoj budžet
          </label>
          <div className="relative">
            <input id="budget_km" name="budget_km" inputMode="numeric" placeholder="npr. 250" defaultValue={request?.budget_km ?? ""} className={`${inputClass} pr-10`} />
            <span className="pointer-events-none absolute right-0 bottom-3 text-sm font-medium text-navy-400">KM</span>
          </div>
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-3 text-navy-800">
        <input type="checkbox" name="needs_help" defaultChecked={request?.needs_help} className="mt-1 size-4 accent-accent-500" />
        <span>
          <span className="font-medium">Treba mi pomoć oko nošenja i utovara</span>
          <span className="block text-sm text-navy-500">Prevoznik dolazi sa ekipom, ne samo sa vozilom.</span>
        </span>
      </label>

      <Photos initial={request?.photos ?? []} />
    </section>
  );
}
