"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { useT } from "#i18n";
import { ArrowLeft } from "lucide-react";
import { LangToggle } from "@/components/LangToggle";
import { AvatarUpload } from "@/components/AvatarUpload";
import { AreaPicker, CarrierTypeTiles, ServicePicker } from "@/components/carrier/pickers";
import { Avatar } from "@/components/dashboard/Avatar";
import { covers, type MapPoint } from "@/components/onboarding/AreaMap";
import { Alert, Button, Field, Logo, labelClass } from "@/components/ui";
import {
  VehicleManager,
  vehicleTitle,
} from "@/components/vehicles/VehicleManager";
import { areaCenter, type Area } from "@/lib/area";
import type { Vehicle } from "@/lib/carrier";
import { msg } from "@/lib/i18n/core";
import { CATEGORIES } from "@/lib/requests";
import { finishCarrierOnboarding } from "./actions";

const STEPS = [
  {
    label: msg("Ko si?"),
    title: msg("Predstavi se"),
    lead: msg("Ovo vide korisnici kad im pošalješ ponudu. Sva polja su obavezna."),
  },
  {
    label: msg("Tvoja slika"),
    title: msg("Dodaj sliku"),
    lead: msg("Korisnici radije biraju prevoznika kojeg vide. Možeš je dodati i kasnije."),
  },
  {
    label: msg("Tvoja vozila"),
    title: msg("Čime voziš"),
    lead: msg("Dodaj sva vozila s kojima radiš. Treba bar jedno."),
  },
  {
    label: msg("Gdje voziš?"),
    title: msg("Tvoje područje"),
    lead: msg("Grad iz kojeg krećeš i koliko daleko ideš. Šaljemo ti ture kojima je utovar ili istovar u krugu."),
  },
  { label: msg("Šta voziš?"), title: msg("Vrste tura"), lead: msg("Označi sve što radiš.") },
  {
    label: msg("Pregled"),
    title: msg("Sve izgleda dobro?"),
    lead: msg("Provjeri podatke prije nego što završiš. Sve možeš kasnije promijeniti."),
  },
];

// Free Pexels photos, one per step; they cross-fade as the steps change
const PHOTOS = [4487512, 11087837, 2199293, 13663664, 5025659, 16325212].map(
  (id) =>
    `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1920`,
);

type State = {
  type: "individual" | "company" | null;
  displayName: string;
  companyId: string;
  phone: string;
  image: string | null;
  area: Area;
  services: string[];
};

type Errors = Partial<
  Record<
    | "type"
    | "displayName"
    | "companyId"
    | "phone"
    | "vehicles"
    | "city"
    | "services",
    string
  >
>;

// Field ids, so the first wrong field can take focus
const FIELD_IDS: Record<keyof Errors, string> = {
  type: "type-individual",
  displayName: "display_name",
  companyId: "company_id",
  phone: "phone",
  vehicles: "vehicles",
  city: "city",
  services: "service-moving",
};

function ReviewRow({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div className="flex items-start justify-between gap-6 border-b border-navy-100 py-4 last:border-b-0">
      <div className="min-w-0">
        <p className={labelClass}>{title}</p>
        <div className="mt-1 text-navy-950">{children}</div>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="shrink-0 text-sm font-medium text-navy-500 underline decoration-navy-200 underline-offset-4 hover:text-navy-950"
      >
        {t("Uredi")}
      </button>
    </div>
  );
}

export function CarrierOnboarding({
  initial,
  vehicles: initialVehicles,
  points,
  userName,
  editStep = null,
}: {
  initial: State;
  vehicles: Vehicle[];
  points: MapPoint[];
  userName: string;
  /** Changing a finished profile: open this step, "Dalje" returns to the review, saving goes back to Profil */
  editStep?: number | null;
}) {
  const t = useT();
  const editing = editStep !== null;
  const [form, setForm] = useState<State>(initial);
  const [vehicles, setVehicles] = useState(initialVehicles);
  const [editingVehicle, setEditingVehicle] = useState(
    initialVehicles.length === 0,
  );
  const [errors, setErrors] = useState<Errors>({});
  const [step, setStep] = useState(editStep ?? 0);
  // Old step slides out, a short loader, then the new one slides in
  const [phase, setPhase] = useState<"idle" | "out" | "loading" | "enter">(
    "idle",
  );
  const [forward, setForward] = useState(true);
  // Where we are going: the progress line moves there while the loader runs
  const [target, setTarget] = useState(editStep ?? 0);
  // Editing from the review step: "Dalje" goes straight back to it
  const [fromReview, setFromReview] = useState(editing && editStep !== STEPS.length - 1);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  const set = <K extends keyof State>(key: K, value: State[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key === "area" ? "city" : key]: undefined }));
  };

  const center = areaCenter(form.area);
  const covered = center
    ? points.filter((p) => covers(center, form.area.radiusKm, p)).length
    : 0;
  const last = step === STEPS.length - 1;

  const validate = (i: number): Errors => {
    const e: Errors = {};
    if (i === 0) {
      if (!form.type)
        e.type = t("Izaberi da li voziš kao fizičko lice ili firma.");
      if (form.displayName.trim().length < 2)
        e.displayName = t("Upiši ime ili naziv firme.");
      if (form.type === "company" && !form.companyId.trim())
        e.companyId = t("Upiši ID broj firme.");
      if (form.phone.replace(/\D/g, "").length < 6)
        e.phone = t("Upiši broj telefona.");
    }
    if (i === 2) {
      if (editingVehicle && vehicles.length)
        e.vehicles = t("Sačuvaj vozilo koje uređuješ ili klikni Odustani.");
      else if (!vehicles.length)
        e.vehicles = t("Dodaj bar jedno vozilo i sačuvaj ga.");
    }
    if (i === 3) {
      if (form.area.city.trim().length < 2) e.city = t("Upiši grad iz kojeg voziš.");
      else if (!center)
        e.city = t("Ovo mjesto nemamo na mapi. Klikni na mapu gdje se nalazi.");
    }
    if (i === 4 && !form.services.length)
      e.services = t("Označi bar jednu vrstu ture.");
    return e;
  };

  // Each step's share of the line: how much of it is filled in
  const fill = (i: number) => {
    const checks = [
      [
        form.type !== null,
        form.displayName.trim().length >= 2,
        form.type !== "company" || form.companyId.trim().length > 0,
        form.phone.replace(/\D/g, "").length >= 6,
      ],
      [Boolean(form.image)],
      [vehicles.length > 0],
      [form.area.city.trim().length >= 2, center !== null],
      [form.services.length > 0],
      [false],
    ][i];
    return Math.max(0.08, checks.filter(Boolean).length / checks.length);
  };

  // Screen readers land on the new step's title, but not on first load
  useEffect(() => {
    if (phase === "idle" && moved.current)
      heading.current?.focus({ preventScroll: true });
  }, [step, phase]);

  const go = (next: number) => {
    if (next === step || phase !== "idle") return;
    moved.current = true;
    setErrors({});
    setTarget(next);
    setForward(next > step);
    setPhase("out");
    setTimeout(() => setPhase("loading"), 200);
    setTimeout(() => {
      setStep(next);
      scroller.current?.scrollTo({ top: 0 });
      setPhase("enter");
      setTimeout(() => setPhase("idle"), 30);
    }, 750);
  };

  const editFromReview = (i: number) => {
    setFromReview(true);
    go(i);
  };

  const back = () =>
    editing ? router.push("/dashboard/profil") : step > 0 ? go(step - 1) : router.push("/dashboard");

  const submit = () => {
    const found = validate(step);
    if (Object.keys(found).length) {
      setErrors(found);
      document
        .getElementById(FIELD_IDS[Object.keys(found)[0] as keyof Errors])
        ?.focus();
      return;
    }
    if (!last) {
      if (fromReview) {
        setFromReview(false);
        return go(STEPS.length - 1);
      }
      return go(step + 1);
    }
    setError("");
    startTransition(async () => {
      const result = await finishCarrierOnboarding({
        type: form.type!,
        displayName: form.displayName,
        companyId: form.companyId,
        phone: form.phone,
        city: form.area.city,
        lat: center![0],
        lng: center![1],
        radiusKm: form.area.radiusKm,
        services: form.services,
        returnTo: editing ? "/dashboard/profil" : "/dashboard",
      });
      if (result?.error) setError(result.error);
    });
  };

  const motion = {
    idle: "translate-x-0 opacity-100",
    out: forward ? "-translate-x-6 opacity-0" : "translate-x-6 opacity-0",
    loading: "opacity-0 transition-none",
    enter: forward
      ? "translate-x-6 opacity-0 transition-none"
      : "-translate-x-6 opacity-0 transition-none",
  }[phase];

  const fieldError = (key: keyof Errors) =>
    errors[key] && <p className="text-sm text-hot-ink">{errors[key]}</p>;

  return (
    <main className="relative isolate min-h-screen on-brand overflow-hidden bg-brand text-white">
      {PHOTOS.map((src, i) => (
        <div
          key={src}
          aria-hidden
          className={`absolute inset-0 -z-20 bg-cover bg-center transition-[opacity,transform] duration-[1400ms] ease-out motion-reduce:transition-none ${i === target ? "scale-100 opacity-100" : "scale-105 opacity-0"}`}
          style={{ backgroundImage: `url(${src})` }}
        />
      ))}
      <div aria-hidden className="absolute inset-0 -z-10 bg-brand/75" />

      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <button
          type="button"
          onClick={back}
          disabled={phase !== "idle" || pending}
          aria-label={
            editing
              ? t("Nazad na profil")
              : step > 0
                ? t("Nazad na korak {label}", { label: t(STEPS[step - 1].label) })
                : t("Nazad na pregled")
          }
          className="group flex items-center gap-2 text-sm font-medium text-white/80 transition-colors hover:text-white disabled:opacity-50"
        >
          <ArrowLeft
            className="size-[18px] transition-transform group-hover:-translate-x-0.5"
            aria-hidden
          />
          {t("Nazad")}
        </button>
        <div className="flex items-center gap-3">
          <LangToggle onDark />
          <Logo light />
        </div>
      </header>

      <div className="flex min-h-screen items-center justify-center px-5 pt-24 pb-10 sm:px-8">
        <div className="flex w-full max-w-2xl flex-col gap-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <p className="font-semibold text-white">{t(STEPS[target].label)}</p>
              <p className="font-medium text-white/70 tabular-nums">
                {target + 1}/{STEPS.length}
              </p>
            </div>
            <div
              role="progressbar"
              aria-label={t("Napredak")}
              aria-valuemin={1}
              aria-valuemax={STEPS.length}
              aria-valuenow={target + 1}
              className="relative flex h-[3px] items-center"
            >
              <span className="h-px w-full bg-white/30" />
              <span
                className="absolute inset-y-0 left-0 bg-signal transition-[width] duration-700 ease-out motion-reduce:transition-none"
                style={{
                  width: `${((target + (target === STEPS.length - 1 ? 1 : fill(target))) / STEPS.length) * 100}%`,
                }}
              />
            </div>
          </div>

          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="relative overflow-hidden rounded-2xl bg-surface text-navy-950"
          >
            {/* The card keeps to the screen; long steps (vehicles, map) scroll inside it */}
            <div
              ref={scroller}
              className="max-h-[calc(100svh-15rem)] overflow-y-auto overscroll-contain"
            >
              <div
                className={`flex flex-col gap-8 p-6 transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none sm:p-10 ${motion}`}
              >
                <div>
                  <h1
                    ref={heading}
                    tabIndex={-1}
                    className="text-3xl font-semibold tracking-[-0.03em] outline-none sm:text-4xl"
                  >
                    {t(STEPS[step].title)}
                  </h1>
                  <p className="mt-2 text-navy-500">{t(STEPS[step].lead)}</p>
                </div>

                {step === 0 && (
                  <div className="flex flex-col gap-8">
                    <CarrierTypeTiles
                      value={form.type}
                      onChange={(type) => set("type", type)}
                      error={errors.type}
                    />
                    <Field
                      id="display_name"
                      label={t(
                        form.type === "company"
                          ? "Naziv firme"
                          : "Ime koje vide korisnici",
                      )}
                      required
                      value={form.displayName}
                      error={errors.displayName}
                      onChange={(e) => set("displayName", e.target.value)}
                      autoComplete={
                        form.type === "company" ? "organization" : "name"
                      }
                    />
                    {form.type === "company" && (
                      <Field
                        id="company_id"
                        label={t("ID broj firme")}
                        inputMode="numeric"
                        required
                        value={form.companyId}
                        error={errors.companyId}
                        onChange={(e) => set("companyId", e.target.value)}
                      />
                    )}
                    <Field
                      id="phone"
                      label={t("Telefon")}
                      type="tel"
                      autoComplete="tel"
                      placeholder="061 234 567"
                      required
                      hint={t("Vidi ga samo onaj s kim dogovoriš posao.")}
                      value={form.phone}
                      error={errors.phone}
                      onChange={(e) => set("phone", e.target.value)}
                    />
                  </div>
                )}

                {step === 1 && (
                  <div className="rounded-xl flex flex-col items-center gap-6 bg-navy-50 px-6 py-10 text-center">
                    <AvatarUpload
                      name={form.displayName || userName}
                      image={form.image}
                      size={128}
                      onUploaded={(image) => set("image", image)}
                    />
                    <div>
                      <p className="font-semibold">
                        {form.displayName || userName}
                      </p>
                      <p className="text-sm text-navy-500">
                        {t(
                          form.image
                            ? "Ovako te vide korisnici."
                            : "JPG, PNG ili WebP.",
                        )}
                      </p>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div
                    id="vehicles"
                    tabIndex={-1}
                    className="flex flex-col gap-3 outline-none"
                  >
                    <VehicleManager
                      initial={vehicles}
                      onChange={(list, editing) => {
                        setVehicles(list);
                        setEditingVehicle(editing);
                        setErrors({});
                      }}
                    />
                    {fieldError("vehicles")}
                  </div>
                )}

                {step === 3 && (
                  <AreaPicker
                    area={form.area}
                    onChange={(area) => set("area", area)}
                    points={points}
                    error={errors.city}
                  />
                )}

                {step === 4 && (
                  <ServicePicker
                    value={form.services}
                    onChange={(services) => set("services", services)}
                    error={errors.services}
                  />
                )}

                {step === 5 && (
                  <div className="flex flex-col">
                    <ReviewRow title={t("Ko si")} onEdit={() => editFromReview(0)}>
                      <div className="flex items-center gap-3">
                        <Avatar
                          name={form.displayName}
                          image={form.image}
                          size={40}
                        />
                        <div>
                          <p className="font-semibold">{form.displayName}</p>
                          <p className="text-sm text-navy-500">
                            {form.type === "company"
                              ? t("Firma, ID {id}", { id: form.companyId })
                              : t("Fizičko lice")}
                            , {form.phone}
                          </p>
                        </div>
                      </div>
                    </ReviewRow>
                    <ReviewRow title={t("Vozila")} onEdit={() => editFromReview(2)}>
                      {vehicles.map((v) => vehicleTitle(t, v)).join(", ")}
                    </ReviewRow>
                    <ReviewRow
                      title={t("Područje")}
                      onEdit={() => editFromReview(3)}
                    >
                      {t("{city}, {n} km okolo", { city: form.area.city, n: form.area.radiusKm })}
                      {points.length > 0 && (
                        <span className="text-navy-500">
                          {" "}
                          {t("({covered} od {total} otvorenih oglasa u krugu)", { covered, total: points.length })}
                        </span>
                      )}
                    </ReviewRow>
                    <ReviewRow
                      title={t("Vrste tura")}
                      onEdit={() => editFromReview(4)}
                    >
                      {form.services.map((s) => t(CATEGORIES[s])).join(", ")}
                    </ReviewRow>
                  </div>
                )}

                {error && <Alert>{error}</Alert>}
              </div>
            </div>

            {(phase === "loading" || pending) && (
              <div
                role="status"
                className={`absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 ${pending ? "bg-white/90" : ""}`}
              >
                <span className="relative size-10">
                  <span className="absolute inset-0 rounded-full border-2 border-navy-100" />
                  <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-accent-500" />
                </span>
                <span className="text-sm font-medium text-navy-500">
                  {t(pending ? "Spremamo tvoj profil" : STEPS[target].title)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-end gap-6 border-t border-navy-100 px-6 py-5 sm:px-10">
              <Button
                type="submit"
                disabled={phase !== "idle"}
                loading={pending}
                className="h-12 px-8"
              >
                {last
                  ? editing
                    ? t("Sačuvaj izmjene")
                    : t("Završi")
                  : fromReview
                    ? t("Nazad na pregled")
                    : step === 1 && !form.image
                      ? t("Preskoči")
                      : t("Dalje")}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
