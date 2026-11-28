"use client";
import {createContext,useContext,useMemo,useRef,type ReactNode,type RefObject} from "react";
import type {DiscoveryResponse,VenueDiscoveryResponse} from "./discovery-contract";
import type {ResultSnapshot} from "./use-discovery-results";
import type {DiscoveryFilters} from "./discovery-filters";

export type DiscoverySnapshot={filters:DiscoveryFilters;collection:"games"|"venues";view?:"all"|"personalized";selectedCardId?:string;games?:ResultSnapshot<DiscoveryResponse>;venues?:ResultSnapshot<VenueDiscoveryResponse>;scroll:number};
type Memory={current:RefObject<DiscoverySnapshot|null>;history:RefObject<Map<string,DiscoverySnapshot>>};
const DiscoveryMemory=createContext<Memory|null>(null);
export function DiscoveryMemoryProvider({children}:{children:ReactNode}){
  const current=useRef<DiscoverySnapshot|null>(null),history=useRef(new Map<string,DiscoverySnapshot>());
  const value=useMemo<Memory>(()=>({current,history}),[]);
  return <DiscoveryMemory.Provider value={value}>{children}</DiscoveryMemory.Provider>;
}
export function useDiscoveryMemory(){const value=useContext(DiscoveryMemory);if(!value)throw new Error("Missing discovery memory provider");return value.current;}
export function useDiscoveryHistory(){const value=useContext(DiscoveryMemory);if(!value)throw new Error("Missing discovery memory provider");return value.history;}
