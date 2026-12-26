import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number, options?: { compact?: boolean }): string {
  if (options?.compact) {
    if (amount >= 10000000) {
      return `₹${(amount / 10000000).toFixed(2).replace(/\.00$/, "")}Cr`;
    }
    if (amount >= 100000) {
      return `₹${(amount / 100000).toFixed(2).replace(/\.00$/, "")}L`;
    }
    if (amount >= 1000) {
      return `₹${(amount / 1000).toFixed(1).replace(/\.0$/, "")}k`;
    }
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Computes a readable foreground color (#ffffff or #09090b) and soft tinted
 * surface variants from a hex brand color so white-label themes stay crisp
 * and accessible in both light and dark modes.
 */
export function isValidHexColor(hex: string): boolean {
  return /^#([0-9a-fA-F]{6})$/.test(hex.trim());
}

export function getBrandCssVars(hexInput: string): Record<string, string> {
  const hex = isValidHexColor(hexInput) ? hexInput.trim() : "#4F46E5";
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);

  // Relative luminance (WCAG)
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  const foreground = lum > 0.45 ? "#09090B" : "#FFFFFF";

  // Slightly darkened hover color
  const darken = (c: number) => Math.max(0, Math.round(c * 0.88));
  const hoverHex = `#${darken(r).toString(16).padStart(2, "0")}${darken(g)
    .toString(16)
    .padStart(2, "0")}${darken(b).toString(16).padStart(2, "0")}`;

  return {
    "--brand": hex,
    "--brand-hover": hoverHex,
    "--brand-foreground": foreground,
    "--brand-soft": `rgba(${r}, ${g}, ${b}, 0.09)`,
    "--brand-soft-strong": `rgba(${r}, ${g}, ${b}, 0.16)`,
    "--brand-border": `rgba(${r}, ${g}, ${b}, 0.22)`,
  };
}
