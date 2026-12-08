import { createContext, useContext } from "react";
import type { BackendFacility } from "../../lib/backendApi";

export interface FacilityContextValue {
  facilities: BackendFacility[];
  selectedFacilityId: string;
  selectedFacility: BackendFacility | null;
  setSelectedFacilityId: (facilityId: string) => void;
  facilitiesLoading: boolean;
  facilitiesError: unknown;
  reloadFacilities: () => void;
}

export const FacilityContext = createContext<FacilityContextValue | null>(null);

/** Hook d'acces au selecteur global de propriete synchronise avec ?facility=. */
export function useFacility(): FacilityContextValue {
  const ctx = useContext(FacilityContext);
  if (!ctx) {
    throw new Error("useFacility must be used within AppShell");
  }
  return ctx;
}
