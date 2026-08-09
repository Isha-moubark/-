import type { DataRecord } from "./types";
import { normalizeRecord } from "./normalize";
import dataset from "../dataset.json";

export const ALL_DATA: DataRecord[] = (dataset as DataRecord[]).map(normalizeRecord);

export function getUniqueValues(field: keyof DataRecord): string[] {
  const set = new Set<string>();
  for (const r of ALL_DATA) {
    const v = r[field];
    if (v && typeof v === "string" && v.trim()) set.add(v.trim());
  }
  return Array.from(set).sort();
}

export const UNIQUE_COLLEGES = getUniqueValues("college");
export const UNIQUE_DEGREES = getUniqueValues("degree");
export const UNIQUE_SPECIALTIES = getUniqueValues("specialty");

export function getSpecialtiesByCollege(college: string): string[] {
  const set = new Set<string>();
  for (const r of ALL_DATA) {
    if (r.college === college && r.specialty && r.specialty.trim()) {
      set.add(r.specialty.trim());
    }
  }
  return Array.from(set).sort();
}

export function getDegreesByCollegeSpecialty(college: string, specialty: string): string[] {
  const set = new Set<string>();
  for (const r of ALL_DATA) {
    if (r.college === college && r.specialty === specialty && r.degree && r.degree.trim()) {
      set.add(r.degree.trim());
    }
  }
  return Array.from(set).sort();
}

export function getCountriesByCollegeSpecialtyDegree(college: string, specialty: string, degree: string): string[] {
  const set = new Set<string>();
  for (const r of ALL_DATA) {
    if (r.college === college && r.specialty === specialty && r.degree === degree && r.country && r.country.trim()) {
      set.add(r.country.trim());
    }
  }
  return Array.from(set).sort();
}
export const UNIQUE_COUNTRIES = getUniqueValues("country");

export const LABELS = ["إنهاء", "تخرج", "تمديد"] as const;

export function getCountsByField(field: keyof DataRecord): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const r of ALL_DATA) {
    const v = r[field];
    if (v && typeof v === "string" && v.trim()) {
      counts[v] = (counts[v] || 0) + 1;
    }
  }
  return counts;
}

export function getLabelCounts(): Record<string, number> {
  return getCountsByField("label");
}

export function getCrossTab(
  field: keyof DataRecord
): Record<string, Record<string, number>> {
  const result: Record<string, Record<string, number>> = {};
  for (const r of ALL_DATA) {
    const v = r[field];
    if (!v || typeof v !== "string" || !v.trim()) continue;
    if (!result[v]) result[v] = {};
    result[v][r.label] = (result[v][r.label] || 0) + 1;
  }
  return result;
}
