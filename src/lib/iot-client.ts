import { createClient } from "@supabase/supabase-js";

// External Supabase project owned by the user (publishable anon key).
const SUPABASE_URL = "https://cfwahigaiileojbbtyhr.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNmd2FoaWdhaWlsZW9qYmJ0eWhyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTAyMDUwNjMsImV4cCI6MjA2NTc4MTA2M30.O2hO12uE_u1d5Wp3u05yPCs5bzep19P7ACubrJ3n9Hk";

export const iot = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export type Leitura = {
  id: number;
  created_at: string;
  temperatura: number;
  umidade: number;
  sensacao_termica: number;
  modo_atual: string;
};
export type EventoIR = {
  id: number;
  created_at: string;
  comando: string;
  origem: string;
  temperatura_gatilho: number | null;
  umidade_gatilho: number | null;
};
export type Config = {
  id: number;
  limiar_frio: number;
  limiar_quente: number;
  limiar_umidade: number;
  modo_automatico: boolean;
  comando_manual_pendente: string | null;
  updated_at: string;
};

export const ONLINE_THRESHOLD_MS = 45_000;
export function isOnline(lastIso: string | undefined, now: number): boolean {
  if (!lastIso) return false;
  return now - new Date(lastIso).getTime() < ONLINE_THRESHOLD_MS;
}
