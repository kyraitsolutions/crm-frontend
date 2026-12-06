import { API_ENDPOINT_PATH } from "@/constants/api's-path";
import { ApiService } from "./api.service";

// Address form helpers (backend: crm-backend/src/controllers/geo.controller.ts).

export type TPostalPlace = { city?: string; district?: string; state?: string; stateCode?: string };

export type TPostalLookup = {
  /** found / not_found; "unavailable" = the lookup couldn't run (don't block the user). */
  status: "found" | "not_found" | "unavailable";
  valid: boolean | null;
  places: TPostalPlace[];
  /** false only when the code is definitely in another state. */
  stateMatches?: boolean;
};

const UNAVAILABLE: TPostalLookup = { status: "unavailable", valid: null, places: [] };

class GeoService extends ApiService {
  private cities = new Map<string, Promise<string[]>>();
  private postal = new Map<string, Promise<TPostalLookup>>();

  /** City names of a state (or of the country). Cached for the visit; failures retry next time. */
  getCities(countryIso: string, stateIso?: string): Promise<string[]> {
    const key = `${countryIso}:${stateIso ?? ""}`;
    const cached = this.cities.get(key);
    if (cached) return cached;
    const request = this.get(API_ENDPOINT_PATH.GEO.CITIES, { country: countryIso, state: stateIso || undefined }, { timeout: 15000 })
      .then((response) => (response.data as unknown as { docs?: string[] } | undefined)?.docs ?? [])
      .catch((error) => {
        this.cities.delete(key);
        throw error;
      });
    this.cities.set(key, request);
    return request;
  }

  /** Never rejects: a failed lookup is "unavailable" so the form can carry on. */
  lookupPostalCode(countryIso: string, code: string, stateIso?: string): Promise<TPostalLookup> {
    const key = `${countryIso}:${code.trim().toUpperCase()}:${stateIso ?? ""}`;
    const cached = this.postal.get(key);
    if (cached) return cached;
    const request = this.get(API_ENDPOINT_PATH.GEO.POSTAL_CODE, { country: countryIso, code: code.trim(), state: stateIso || undefined }, { timeout: 8000 })
      .then((response) => (response.data as unknown as TPostalLookup | undefined) ?? UNAVAILABLE)
      .catch(() => UNAVAILABLE)
      .then((result) => {
        if (result.status === "unavailable") this.postal.delete(key);
        return result;
      });
    this.postal.set(key, request);
    return request;
  }
}

export const geoService = new GeoService();
