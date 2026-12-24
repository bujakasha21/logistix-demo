"use client";

import { useId, useState } from "react";
import { MapPin } from "lucide-react";
import { inputClass, labelClass } from "@/components/ui";
import { suggestPlaces } from "@/lib/places";

export function CityInput({
  name,
  label,
  defaultValue = "",
  placeholder,
  required = true,
  value: controlled,
  onValueChange,
}: {
  required?: boolean;
  /** Controlled mode: the parent keeps the value */
  value?: string;
  onValueChange?: (value: string) => void;
  name: string;
  label: string;
  defaultValue?: string;
  placeholder?: string;
}) {
  const id = useId();
  const [own, setOwn] = useState(defaultValue);
  const value = controlled ?? own;
  const setValue = (next: string) => (onValueChange ? onValueChange(next) : setOwn(next));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const options = suggestPlaces(value).filter((p) => p !== value);
  const show = open && options.length > 0;

  const pick = (place: string) => {
    setValue(place);
    setOpen(false);
  };

  return (
    <div className="relative flex flex-col gap-1">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        name={name}
        required={required}
        minLength={2}
        maxLength={100}
        autoComplete="off"
        role="combobox"
        aria-expanded={show}
        aria-controls={`${id}-list`}
        aria-activedescendant={show ? `${id}-${active}` : undefined}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % options.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a - 1 + options.length) % options.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            pick(options[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className={inputClass}
      />
      {show && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute top-full right-0 left-0 z-20 mt-1 overflow-hidden rounded-xl bg-surface py-1 shadow-card ring-1 ring-navy-100"
        >
          {options.map((place, i) => (
            <li
              key={place}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(place);
              }}
              onMouseEnter={() => setActive(i)}
              className="flex cursor-pointer items-center gap-2.5 px-3 py-2.5 text-navy-700 aria-selected:bg-navy-50 aria-selected:text-navy-950"
            >
              <MapPin className="size-4 text-accent-ink" strokeWidth={1.75} aria-hidden />
              {place}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
