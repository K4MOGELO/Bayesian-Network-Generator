"use client";
import { createContext, useContext, useState, ReactNode } from "react";
import { ModelSummary } from "./api";

type Ctx = {
  active: ModelSummary | null;
  setActive: (m: ModelSummary | null) => void;
};

const ModelCtx = createContext<Ctx>({ active: null, setActive: () => {} });

export function ModelProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ModelSummary | null>(null);
  return <ModelCtx.Provider value={{ active, setActive }}>{children}</ModelCtx.Provider>;
}

export function useActiveModel() {
  return useContext(ModelCtx);
}
