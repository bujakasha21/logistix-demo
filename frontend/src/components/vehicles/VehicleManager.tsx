"use client";

import { useRef, useState, useTransition, type KeyboardEvent } from "react";
import { ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteVehicle, saveVehicle } from "@/app/dashboard/vozila/actions";
import { Switch, Tile, UnitInput, pillClass } from "@/components/form/controls";
import { Alert, Button, Field } from "@/components/ui";
import type { Vehicle, VehicleInput } from "@/lib/carrier";
import { formatNumber } from "@/lib/format";
import { VEHICLES, VEHICLE_ICONS } from "@/lib/vehicles";

const PAYLOADS = [1000, 3500, 7500, 24000];

type Draft = {
  type: string;
  name: string;
  image: string | null;
  payload: string;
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
  payload: "",
  volume: "",
  length: "",
  width: "",
  height: "",
  hasLift: false,
  fuel: "",
};

const toDraft = (v: Vehicle): Draft => ({
  type: v.type,
  name: v.name ?? "",
  image: v.image,
  payload: formatNumber(v.payload_kg),
  volume: v.volume_m3 ? formatNumber(Number(v.volume_m3)) : "",
  length: v.length_cm ? String(v.length_cm) : "",
  width: v.width_cm ? String(v.width_cm) : "",
  height: v.height_cm ? String(v.height_cm) : "",
  hasLift: v.has_lift,
  fuel: v.fuel_l_per_100km ? formatNumber(Number(v.fuel_l_per_100km)) : "",
});

/*
 * Numbers are typed the local way: "1.000" kg is a thousand (dot groups digits),
 * "12,5" m³ has a decimal comma. The fields are text, so the browser does not guess.
 */
type Parsed = { value: number | null; error?: string };

function parseKg(raw: string): Parsed {
  const text = raw.trim().replace(/\s/g, "");
  if (!text) return { value: null, error: "Upiši nosivost." };
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(text))
    return { value: null, error: "Upiši cijeli broj kilograma, npr. 1.500." };
  const kg = Number(text.replaceAll(".", ""));
  if (kg < 1 || kg > 60000)
    return { value: null, error: "Nosivost je od 1 do 60.000 kg." };
  return { value: kg };
}

function parseVolume(raw: string): Parsed {
  const text = raw.trim().replace(",", ".");
  if (!text) return { value: null };
  const m3 = Number(text);
  if (!Number.isFinite(m3) || m3 <= 0 || m3 > 200)
    return { value: null, error: "Od 0,1 do 200 m³." };
  return { value: Math.round(m3 * 10) / 10 };
}

function parseFuel(raw: string): Parsed {
  const text = raw.trim().replace(",", ".");
  if (!text) return { value: null };
  const litres = Number(text);
  if (!Number.isFinite(litres) || litres < 3 || litres > 80)
    return { value: null, error: "Od 3 do 80 l na 100 km." };
  return { value: Math.round(litres * 10) / 10 };
}

function parseCm(raw: string): Parsed {
  const text = raw.trim().replace(",", ".");
  if (!text) return { value: null };
  const n = Number(text);
  if (!Number.isFinite(n) || n <= 0)
    return { value: null, error: "Upiši broj veći od nule." };
  if (Number.isInteger(n)) return { value: n };
  // A decimal here is almost always metres: 1,90 → 190 cm
  const cm = Math.round(n < 30 ? n * 100 : n);
  return { value: null, error: `U cm: ${cm}` };
}

export function vehicleTitle(v: Pick<Vehicle, "name" | "type">) {
  return v.name || VEHICLES[v.type] || v.type;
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
      className={`${size} shrink-0 object-cover`}
    />
  ) : (
    <span className={`${size} grid shrink-0 place-items-center bg-navy-50`}>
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
        : toDraft(vehicles.find((v) => v.id === target)!),
    );
    report(vehicles, true);
  };

  const close = () => {
    setOpen(null);
    report(vehicles, false);
  };

  const upload = async (file: File) => {
    setUploading(true);
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/vehicle-photo", { method: "POST", body });
    const data = await res.json().catch(() => null);
    setUploading(false);
    if (!res.ok)
      return setErrors((e) => ({
        ...e,
        image: data?.error ?? "Slika nije sačuvana.",
      }));
    set("image", data.image);
  };

  const save = () => {
    const found: typeof errors = {};
    if (!draft.name.trim())
      found.name = "Upiši kako se vozilo zove, npr. Mercedes Sprinter.";
    if (!draft.type) found.type = "Izaberi vrstu vozila.";
    const payload = parseKg(draft.payload);
    const volume = parseVolume(draft.volume);
    const length = parseCm(draft.length);
    const width = parseCm(draft.width);
    const height = parseCm(draft.height);
    const fuel = parseFuel(draft.fuel);
    if (payload.error) found.payload = payload.error;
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
      payload_kg: payload.value!,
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
      className="flex flex-col gap-7 border border-navy-200 p-5 sm:p-6"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
        <button
          type="button"
          onClick={() => photo.current?.click()}
          disabled={uploading}
          className="group relative grid size-28 shrink-0 place-items-center overflow-hidden border border-dashed border-navy-200 bg-navy-50 text-navy-400 hover:border-accent-500 disabled:opacity-60"
          aria-label={
            draft.image ? "Promijeni sliku vozila" : "Dodaj sliku vozila"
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
              {uploading ? "Šaljem…" : "Slika vozila"}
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
            label="Naziv vozila"
            placeholder="npr. Mercedes Sprinter"
            maxLength={80}
            value={draft.name}
            error={errors.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </div>
      </div>
      {errors.image && (
        <p className="-mt-4 text-sm text-red-600">{errors.image}</p>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Vrsta vozila</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.entries(VEHICLES).map(([value, label]) => (
            <Tile
              key={value}
              icon={VEHICLE_ICONS[value]}
              label={label}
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
        {errors.type && <p className="text-sm text-red-600">{errors.type}</p>}
      </fieldset>

      <div className="flex flex-col gap-3">
        <UnitInput
          type="text"
          id="vehicle-payload"
          label="Nosivost"
          unit="kg"
          placeholder="1.500"
          value={draft.payload}
          error={errors.payload}
          onChange={(e) => set("payload", e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          {PAYLOADS.map((kg) => (
            <button
              key={kg}
              type="button"
              aria-pressed={parseKg(draft.payload).value === kg}
              onClick={() => set("payload", formatNumber(kg))}
              className={pillClass}
            >
              {formatNumber(kg)} kg
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
        <UnitInput
          type="text"
          id="vehicle-volume"
          label="Zapremina"
          unit="m³"
          value={draft.volume}
          error={errors.volume}
          onChange={(e) => set("volume", e.target.value)}
        />
        <UnitInput
          type="text"
          id="vehicle-length"
          label="Dužina"
          unit="cm"
          value={draft.length}
          error={errors.length}
          onChange={(e) => set("length", e.target.value)}
        />
        <UnitInput
          type="text"
          id="vehicle-width"
          label="Širina"
          unit="cm"
          value={draft.width}
          error={errors.width}
          onChange={(e) => set("width", e.target.value)}
        />
        <UnitInput
          type="text"
          id="vehicle-height"
          label="Visina"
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
          label="Potrošnja (neobavezno)"
          unit="l/100 km"
          inputMode="decimal"
          value={draft.fuel}
          error={errors.fuel}
          onChange={(e) => set("fuel", e.target.value)}
        />
        <p className="mt-1 text-xs text-navy-500">
          Za procjenu troška goriva na turi. Bez nje računamo okvirno za ovu vrstu vozila.
        </p>
      </div>

      <Switch
        label="Hidraulična rampa"
        text="Za teške terete bez ručnog utovara."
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
          Sačuvaj vozilo
        </Button>
        {vehicles.length > 0 && (
          <button
            type="button"
            onClick={close}
            className="text-sm font-medium text-navy-500 hover:text-navy-950"
          >
            Odustani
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
            className={`flex items-center gap-4 border border-navy-100 p-3 transition-opacity ${pending ? "opacity-60" : ""}`}
          >
            <Thumb vehicle={v} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-navy-950">
                {vehicleTitle(v)}
              </p>
              <p className="truncate text-sm text-navy-500">
                {VEHICLES[v.type]}, {formatNumber(v.payload_kg)} kg
                {v.volume_m3 ? `, ${formatNumber(Number(v.volume_m3))} m³` : ""}
                {v.has_lift ? ", rampa" : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => edit(v.id)}
              disabled={open !== null || pending}
              aria-label={`Uredi ${vehicleTitle(v)}`}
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
                  ? "Prevoznik mora imati bar jedno vozilo"
                  : undefined
              }
              aria-label={`Obriši ${vehicleTitle(v)}`}
              className="grid size-9 place-items-center text-navy-400 hover:text-red-600 disabled:opacity-40 disabled:hover:text-navy-400"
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
          className="flex items-center justify-center gap-2 border border-dashed border-navy-200 py-4 text-sm font-medium text-navy-600 transition-colors hover:border-accent-500 hover:text-navy-950"
        >
          <Plus className="size-4 text-accent-ink" aria-hidden />
          {vehicles.length ? "Dodaj još jedno vozilo" : "Dodaj vozilo"}
        </button>
      )}
    </div>
  );
}
