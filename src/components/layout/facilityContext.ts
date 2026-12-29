import { createContext, useContext } from "react";
import type { BackendFacility } from "../../lib/backendApi";
import type { PropertyOption } from "../../lib/properties";

export interface FacilityContextValue {
  facilities: BackendFacility[];
  facilitiesLoading: boolean;
  facilitiesError: unknown;
  reloadFacilities: () => void;
  /** Every property, including those that only exist in uploaded files. */
  properties: PropertyOption[];
  selectedProperty: PropertyOption | null;
  selectProperty: (key: string) => void;
  /** Address of a page opened on one property, given by its name in the data. */
  linkTo: (path: string, dataName: string) => string;
  /** The selected property when it exists in ParkGrid (lanes, phone answering). */
  selectedFacilityId: string;
  selectedFacility: BackendFacility | null;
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
