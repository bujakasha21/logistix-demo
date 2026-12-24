"use client";

import { useRef, useState, useTransition, type KeyboardEvent } from "react";
import { useT } from "#i18n";
import { ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteVehicle, saveVehicle } from "@/app/dashboard/vozila/actions";
import { Switch, Tile, UnitInput, pillClass } from "@/components/form/controls";
import { Alert, Button, Field, labelClass } from "@/components/ui";
import type { Vehicle, VehicleInput } from "@/lib/carrier";
import { uploadImage } from "@/lib/upload-image";
import type { T } from "@/lib/i18n/core";
import { PAYLOAD_CLASSES, VEHICLES, VEHICLE_ICONS, payloadClass } from "@/lib/vehicles";

type Draft = {
  type: string;
  name: string;
  image: string | null;
  /** Top of the weight class in kg */
  payload: number | null;
  volume: string;
  length: string;
  width: string;
  height: string;
  hasLift: boolean;
  fuel: string;
};

const EMPTY: Draft = {
  type: "",
  name: "",
  image: null,
  payload: null,
  volume: "",
  length: "",
  width: "",
  height: "",
  hasLift: false,
  fuel: "",
};

const toDraft = (t: T, v: Vehicle): Draft => ({
  type: v.type,
  name: v.name ?? "",
  image: v.image,
  // An older exact number becomes its class
  payload: PAYLOAD_CLASSES.find((c) => v.payload_kg <= c.kg)?.kg ?? 40000,
  volume: v.volume_m3 ? t.number(Number(v.volume_m3)) : "",
  length: v.length_cm ? String(v.length_cm) : "",
  width: v.width_cm ? String(v.width_cm) : "",
  height: v.height_cm ? String(v.height_cm) : "",
  hasLift: v.has_lift,
  fuel: v.fuel_l_per_100km ? t.number(Number(v.fuel_l_per_100km)) : "",
});

/*
 * Numbers are typed the local way: "1.000" kg is a thousand (dot groups digits),
 * "12,5" m³ has a decimal comma. The fields are text, so the browser does not guess.
 */
type Parsed = { value: number | null; error?: string };

function parseVolume(t: T, raw: string): Parsed {
  const text = raw.trim().replace(",", ".");
  if (!text) return { value: null };
  const m3 = Number(text);
  if (!Number.isFinite(m3) || m3 <= 0 || m3 > 200)
    return { value: null, error: t("Od 0,1 do 200 m³.") };
  return { value: Math.round(m3 * 10) / 10 };
}

function parseFuel(t: T, raw: string): Parsed {
  const text = raw.trim().replace(",", ".");
  if (!text) return { value: null };
  const litres = Number(text);
  if (!Number.isFinite(litres) || litres < 3 || litres > 80)
    return { value: null, error: t("Od 3 do 80 l na 100 km.") };
  return { value: Math.round(litres * 10) / 10 };
}

function parseCm(t: T, raw: string): Parsed {
  const text = raw.trim().replace(",", ".");
  if (!text) return { value: null };
  const n = Number(text);
  if (!Number.isFinite(n) || n <= 0)
    return { value: null, error: t("Upiši broj veći od nule.") };
  if (Number.isInteger(n)) return { value: n };
  // A decimal here is almost always metres: 1,90 → 190 cm
  const cm = Math.round(n < 30 ? n * 100 : n);
  return { value: null, error: t("U cm: {n}", { n: cm }) };
}

export function vehicleTitle(t: T, v: Pick<Vehicle, "name" | "type">) {
  return v.name || t(VEHICLES[v.type] || v.type);
}

function Thumb({
  vehicle,
  size = "size-14",
}: {
  vehicle: Pick<Vehicle, "image" | "type">;
  size?: string;
}) {
  const Icon = VEHICLE_ICONS[vehicle.type];
  return vehicle.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={vehicle.image}
      alt=""
      className={`${size} shrink-0 rounded-lg object-cover`}
    />
  ) : (
    <span className={`${size} grid shrink-0 place-items-center`}>
      {Icon && (
        <Icon className="size-6 text-navy-400" strokeWidth={1.5} aria-hidden />
      )}
    </span>
  );
}

/**
 * The carrier's vehicles: saved ones fold into a single line with a pencil to edit,
 * one editor is open at a time. Works inside another form (the onboarding), so it has no <form> of its own.
 */
export function VehicleManager({
  initial,
  keepOne = false,
  onChange,
}: {
  initial: Vehicle[];
  /** In the dashboard a carrier always keeps at least one vehicle */
  keepOne?: boolean;
  onChange?: (vehicles: Vehicle[], editing: boolean) => void;
}) {
  const t = useT();
  const [vehicles, setVehicles] = useState(initial);
  // null: nothing open, "new": a new vehicle, a number: editing that vehicle
  const [open, setOpen] = useState<number | "new" | null>(
    initial.length ? null : "new",
  );
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<
    Partial<Record<keyof Draft | "form", string>>
  >({});
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const photo = useRef<HTMLInputElement>(null);

  const report = (list: Vehicle[], editing: boolean) =>
    onChange?.(list, editing);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined, form: undefined }));
  };

  const edit = (target: number | "new") => {
    setOpen(target);
    setErrors({});
    setDraft(
      target === "new"
        ? EMPTY
        : toDraft(t, vehicles.find((v) => v.id === target)!),
    );
    report(vehicles, true);
  };

  const close = () => {
    setOpen(null);
    report(vehicles, false);
  };

  const upload = async (file: File) => {
    setUploading(true);
    const { url, error } = await uploadImage("/api/vehicle-photo", file);
    setUploading(false);
    setErrors((e) => ({ ...e, image: error }));
    if (url) set("image", url);
  };

  const save = () => {
    const found: typeof errors = {};
    if (!draft.name.trim())
      found.name = t("Upiši kako se vozilo zove, npr. Mercedes Sprinter.");
    if (!draft.type) found.type = t("Izaberi vrstu vozila.");
    const volume = parseVolume(t, draft.volume);
    const length = parseCm(t, draft.length);
    const width = parseCm(t, draft.width);
    const height = parseCm(t, draft.height);
    const fuel = parseFuel(t, draft.fuel);
    if (!draft.payload) found.payload = t("Izaberi nosivost.");
    if (volume.error) found.volume = volume.error;
    if (length.error) found.length = length.error;
    if (width.error) found.width = width.error;
    if (height.error) found.height = height.error;
    if (fuel.error) found.fuel = fuel.error;
    if (Object.keys(found).length) {
      setErrors(found);
      const first = Object.keys(found)[0];
      document
        .getElementById(
          first === "type" ? "vehicle-type-van" : `vehicle-${first}`,
        )
        ?.focus();
      return;
    }

    const data: VehicleInput = {
      type: draft.type,
      name: draft.name.trim(),
      image: draft.image,
      payload_kg: draft.payload!,
      volume_m3: volume.value,
      length_cm: length.value,
      width_cm: width.value,
      height_cm: height.value,
      has_lift: draft.hasLift,
      fuel_l_per_100km: fuel.value,
    };
    start(async () => {
      const result = await saveVehicle(
        data,
        typeof open === "number" ? open : undefined,
      );
      if (!result.vehicle) return setErrors({ form: result.error });
      const saved = result.vehicle;
      const list =
        typeof open === "number"
          ? vehicles.map((v) => (v.id === saved.id ? saved : v))
          : [...vehicles, saved];
      setVehicles(list);
      setOpen(null);
      report(list, false);
    });
  };

  const remove = (id: number) =>
    start(async () => {
      await deleteVehicle(id);
      const list = vehicles.filter((v) => v.id !== id);
      setVehicles(list);
      if (!list.length) {
        setOpen("new");
        setDraft(EMPTY);
      }
      report(list, !list.length);
    });

  // Enter in a field saves the vehicle, not the form around it
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
      e.preventDefault();
      save();
    }
  };

  const editor = (
    <div
      onKeyDown={onKeyDown}
      className="card flex flex-col gap-7 p-5 sm:p-6"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
        <button
          type="button"
          onClick={() => photo.current?.click()}
          disabled={uploading}
          className="group relative grid size-28 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-navy-200 bg-navy-50 text-navy-400 hover:border-accent-500 disabled:opacity-60"
          aria-label={
            t(draft.image ? "Promijeni sliku vozila" : "Dodaj sliku vozila")
          }
        >
          {draft.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={draft.image}
              alt=""
              className="absolute inset-0 size-full object-cover"
            />
          ) : (
            <span className="flex flex-col items-center gap-1.5 text-xs font-medium">
              <ImagePlus
                className="size-6 text-accent-ink"
                strokeWidth={1.5}
                aria-hidden
              />
              {t(uploading ? "Šaljem…" : "Slika vozila")}
            </span>
          )}
        </button>
        <input
          ref={photo}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
        />
        <div className="flex-1">
          <Field
            id="vehicle-name"
            label={t("Naziv vozila")}
            placeholder={t("npr. Mercedes Sprinter")}
            maxLength={80}
            value={draft.name}
            error={errors.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </div>
      </div>
      {errors.image && (
        <p className="-mt-4 text-sm text-hot-ink">{t(errors.image)}</p>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">{t("Vrsta vozila")}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.entries(VEHICLES).map(([value, label]) => (
            <Tile
              key={value}
              icon={VEHICLE_ICONS[value]}
              label={t(label)}
              input={
                <input
                  type="radio"
                  id={`vehicle-type-${value}`}
                  name="vehicle-type"
                  className="sr-only"
                  checked={draft.type === value}
                  onChange={() => set("type", value)}
                />
              }
            />
          ))}
        </div>
        {errors.type && <p className="text-sm text-hot-ink">{errors.type}</p>}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className={`mb-3 ${labelClass}`}>{t("Nosivost")}</legend>
        <div className="flex flex-wrap gap-2">
          {PAYLOAD_CLASSES.map((c, i) => (
            <button
              key={c.kg}
              id={i === 0 ? "vehicle-payload" : undefined}
              type="button"
              aria-pressed={draft.payload === c.kg}
              onClick={() => set("payload", c.kg)}
              className={pillClass}
            >
              {t(c.label)}
            </button>
          ))}
        </div>
        {errors.payload && <p className="text-sm text-hot-ink">{errors.payload}</p>}
      </fieldset>

      <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
        <UnitInput
          type="text"
          id="vehicle-volume"
          label={t("Zapremina")}
          unit="m³"
          value={draft.volume}
          error={errors.volume}
          onChange={(e) => set("volume", e.target.value)}
        />
        <UnitInput
          type="text"
          id="vehicle-length"
          label={t("Dužina")}
          unit="cm"
          value={draft.length}
          error={errors.length}
          onChange={(e) => set("length", e.target.value)}
        />
        <UnitInput
          type="text"
          id="vehicle-width"
          label={t("Širina")}
          unit="cm"
          value={draft.width}
          error={errors.width}
          onChange={(e) => set("width", e.target.value)}
        />
        <UnitInput
          type="text"
          id="vehicle-height"
          label={t("Visina")}
          unit="cm"
          value={draft.height}
          error={errors.height}
          onChange={(e) => set("height", e.target.value)}
        />
      </div>

      <div className="max-w-60">
        <UnitInput
          type="text"
          id="vehicle-fuel"
          label={t("Potrošnja (neobavezno)")}
          unit={t("l/100 km")}
          inputMode="decimal"
          value={draft.fuel}
          error={errors.fuel}
          onChange={(e) => set("fuel", e.target.value)}
        />
        <p className="mt-1 text-xs text-navy-500">
          {t("Za procjenu troška goriva na turi. Bez nje računamo okvirno za ovu vrstu vozila.")}
        </p>
      </div>

      <Switch
        label={t("Hidraulična rampa")}
        text={t("Za teške terete bez ručnog utovara.")}
        checked={draft.hasLift}
        onChange={(e) => set("hasLift", e.target.checked)}
      />

      {errors.form && <Alert>{errors.form}</Alert>}

      <div className="flex items-center gap-5">
        <Button
          type="button"
          onClick={save}
          loading={pending}
          className="h-11 px-6"
        >
          {t("Sačuvaj vozilo")}
        </Button>
        {vehicles.length > 0 && (
          <button
            type="button"
            onClick={close}
            className="text-sm font-medium text-navy-500 hover:text-navy-950"
          >
            {t("Odustani")}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      {vehicles.map((v) =>
        open === v.id ? (
          <div key={v.id}>{editor}</div>
        ) : (
          <div
            key={v.id}
            className={`card flex items-center gap-4 p-3 transition-opacity ${pending ? "opacity-60" : ""}`}
          >
            <Thumb vehicle={v} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-navy-950">
                {vehicleTitle(t, v)}
              </p>
              <p className="truncate text-sm text-navy-500">
                {t(VEHICLES[v.type])}, {t(payloadClass(v.payload_kg))}
                {v.volume_m3 ? `, ${t.number(Number(v.volume_m3))} m³` : ""}
                {v.has_lift ? `, ${t("rampa")}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => edit(v.id)}
              disabled={open !== null || pending}
              aria-label={t("Uredi {name}", { name: vehicleTitle(t, v) })}
              className="grid size-9 place-items-center text-navy-400 hover:text-accent-ink disabled:opacity-40"
            >
              <Pencil className="size-[18px]" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => remove(v.id)}
              disabled={
                open !== null || pending || (keepOne && vehicles.length === 1)
              }
              title={
                keepOne && vehicles.length === 1
                  ? t("Prevoznik mora imati bar jedno vozilo")
                  : undefined
              }
              aria-label={t("Obriši {name}", { name: vehicleTitle(t, v) })}
              className="grid size-9 place-items-center text-navy-400 hover:text-hot-ink disabled:opacity-40 disabled:hover:text-navy-400"
            >
              <Trash2 className="size-[18px]" strokeWidth={1.75} />
            </button>
          </div>
        ),
      )}

      {open === "new" && editor}

      {open === null && (
        <button
          type="button"
          onClick={() => edit("new")}
          className="rounded-xl flex items-center justify-center gap-2 border border-dashed border-navy-200 bg-card py-4 text-sm font-medium text-navy-600 transition-colors hover:border-accent-500 hover:text-navy-950"
        >
          <Plus className="size-4 text-accent-ink" aria-hidden />
          {t(vehicles.length ? "Dodaj još jedno vozilo" : "Dodaj vozilo")}
        </button>
      )}
    </div>
  );
}
