import { FormError } from "@/lib/guard";

export function dollars(cents: number): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: whole ? 0 : 2,
    minimumFractionDigits: whole ? 0 : 2,
  }).format(cents / 100);
}

export function priceLabel(cents: number, interval: string): string {
  return `${dollars(cents)}${interval}`;
}

export function prettyTime(value: string): string {
  const [hourText, minuteText] = value.split(":");
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return value;
  const suffix = hour >= 12 ? "pm" : "am";
  const clock = hour % 12 || 12;
  return `${clock}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export function prettyDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month || !date) return day;
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(year, month - 1, date));
}

export function prettyStamp(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function textValue(form: FormData, key: string, max: number, required = false, label = "this field"): string {
  const raw = form.get(key);
  const value = typeof raw === "string" ? raw.trim() : "";
  if (required && value === "") throw new FormError(`Add ${label}.`);
  if (value.length > max) throw new FormError(`${label} is too long.`);
  return value;
}

export function emailValue(form: FormData, key: string, required = true): string {
  const value = textValue(form, key, 160, required, "an email address");
  if (value === "") return "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new FormError("Enter a valid email address.");
  return value;
}

export function intValue(form: FormData, key: string, min: number, max: number, label = "a number"): number {
  const raw = textValue(form, key, 20, true, label);
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) throw new FormError(`Enter ${label}.`);
  return value;
}

export function checked(form: FormData, key: string): boolean {
  return form.get(key) === "on" || form.get(key) === "yes";
}

export function slugValue(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/\/+/g, "/");
}
