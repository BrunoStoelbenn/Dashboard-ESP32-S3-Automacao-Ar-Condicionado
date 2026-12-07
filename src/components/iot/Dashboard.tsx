import { useCallback, useEffect, useState } from "react";
import {
  CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Droplets, Flame, Snowflake, Thermometer, Wind, Gauge, Loader2, Power } from "lucide-react";
import { toast } from "sonner";
import { iot, isOnline, type Config, type EventoIR, type Leitura } from "@/lib/iot-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const modoClass: Record<string, string> = {
  CONGELAR: "bg-mode-cold/15 text-mode-cold border-mode-cold/40",
  ESQUENTAR: "bg-mode-hot/15 text-mode-hot border-mode-hot/40",
  DESUMIDIFICAR: "bg-mode-dry/15 text-mode-dry border-mode-dry/40",
  DESLIGAR: "bg-destructive/15 text-destructive border-destructive/40",
  IDEAL: "bg-mode-ideal/15 text-mode-ideal border-mode-ideal/40",
};
const fmt = (v: number | null | undefined, d = 1) => (v == null ? "—" : Number(v).toFixed(d));
const dt = (iso: string) => new Date(iso).toLocaleString("pt-BR");
const hr = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR");

export function Dashboard() {
  const [leituras, setLeituras] = useState<Leitura[]>([]);
  const [eventos, setEventos] = useState<EventoIR[]>([]);
  const [config, setConfig] = useState<Config | null>(null);
  const [form, setForm] = useState({ limiar_frio: "", limiar_quente: "", limiar_umidade: "" });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    const [l, e, c] = await Promise.all([
      iot.from("leituras_sensores").select("*").order("created_at", { ascending: false }).limit(30),
      iot.from("eventos_ir").select("*").order("created_at", { ascending: false }).limit(50),
      iot.from("configuracoes_dispositivo").select("*").eq("id", 1).maybeSingle(),
    ]);
    if (l.data) setLeituras(l.data as Leitura[]);
    if (e.data) setEventos(e.data as EventoIR[]);
    if (c.data) setConfig(c.data as Config);
  }, []);

  useEffect(() => {
    void load();
    const poll = setInterval(() => void load(), 5000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const ch = iot
      .channel("iot-dashboard")
      .on("postgres_changes", { event: "*", schema: "public", table: "leituras_sensores" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "eventos_ir" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "configuracoes_dispositivo" }, () => void load())
      .subscribe();
    return () => { clearInterval(poll); clearInterval(tick); void iot.removeChannel(ch); };
  }, [load]);

  useEffect(() => {
    if (config && !dirty)
      setForm({
        limiar_frio: String(config.limiar_frio),
        limiar_quente: String(config.limiar_quente),
        limiar_umidade: String(config.limiar_umidade),
      });
  }, [config, dirty]);

  const ultima = leituras[0];
  const online = isOnline(ultima?.created_at, now);
  const chartData = [...leituras].reverse().map((r) => ({ hora: hr(r.created_at), temperatura: r.temperatura, umidade: r.umidade }));

  async function updateConfig(patch: Partial<Config>) {
    const { error } = await iot.from("configuracoes_dispositivo").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) { toast.error("Falha ao salvar: " + error.message); return false; }
    setConfig((c) => (c ? { ...c, ...patch } : c));
    return true;
  }

  async function salvar() {
    const vals = { limiar_frio: Number(form.limiar_frio), limiar_quente: Number(form.limiar_quente), limiar_umidade: Number(form.limiar_umidade) };
    if (Object.values(vals).some((v) => Number.isNaN(v))) { toast.error("Valores inválidos"); return; }
    setSaving(true);
    if (await updateConfig(vals)) { toast.success("Parâmetros salvos"); setDirty(false); }
    setSaving(false);
  }

  const pendente = config?.comando_manual_pendente;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:py-10">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:justify-between">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">Controle Climático IoT — ESP32-S3</h1>
            <p className="text-sm text-muted-foreground">Última leitura: {ultima ? dt(ultima.created_at) : "nenhuma"}</p>
          </div>
          <Badge variant="outline" className={online ? "border-mode-ideal/40 bg-mode-ideal/15 text-mode-ideal" : "text-muted-foreground"}>
            <span className={`mr-1.5 inline-block size-2 rounded-full ${online ? "animate-pulse bg-mode-ideal" : "bg-muted-foreground"}`} />
            {online ? "Online" : "Offline"}
          </Badge>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat icon={<Thermometer />} label="Temperatura Atual" value={`${fmt(ultima?.temperatura)} °C`} />
          <Stat icon={<Droplets />} label="Umidade Relativa" value={`${fmt(ultima?.umidade)} %`} />
          <Stat icon={<Gauge />} label="Sensação Térmica" value={`${fmt(ultima?.sensacao_termica)} °C`} />
          <Card className="border-border/60 bg-card/60">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Estado / Modo Atual</CardTitle></CardHeader>
            <CardContent>
              <Badge variant="outline" className={`px-3 py-1 text-base ${modoClass[ultima?.modo_atual ?? ""] ?? ""}`}>{ultima?.modo_atual ?? "—"}</Badge>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-4 lg:grid-cols-3">
          <Card className="border-border/60 bg-card/60 lg:col-span-2">
            <CardHeader><CardTitle className="text-base">Histórico — últimas 30 leituras</CardTitle></CardHeader>
            <CardContent className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="hora" stroke="var(--muted-foreground)" fontSize={11} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={11} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                  <Legend />
                  <Line type="monotone" dataKey="temperatura" name="Temperatura (°C)" stroke="var(--mode-hot)" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="umidade" name="Umidade (%)" stroke="var(--mode-cold)" strokeWidth={2} dot={false} />
                  {config && <ReferenceLine y={config.limiar_quente} stroke="var(--mode-hot)" strokeDasharray="6 4" label={{ value: "Limiar quente", fill: "var(--mode-hot)", fontSize: 11, position: "insideTopRight" }} />}
                  {config && <ReferenceLine y={config.limiar_frio} stroke="var(--mode-cold)" strokeDasharray="6 4" label={{ value: "Limiar frio", fill: "var(--mode-cold)", fontSize: 11, position: "insideBottomLeft" }} />}
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/60">
            <CardHeader><CardTitle className="text-base">Controle Remoto e Setpoints</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between rounded-lg border border-border/60 p-3">
                <div>
                  <Label htmlFor="auto">Modo automático</Label>
                  <p className="text-xs text-muted-foreground">{config?.modo_automatico ? "Autônomo" : "Manual"}</p>
                </div>
                <Switch id="auto" checked={!!config?.modo_automatico} disabled={!config} onCheckedChange={(v) => void updateConfig({ modo_automatico: v })} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([["limiar_frio", "Frio (°C)"], ["limiar_quente", "Quente (°C)"], ["limiar_umidade", "Umidade (%)"]] as const).map(([k, l]) => (
                  <div key={k} className="space-y-1">
                    <Label htmlFor={k} className="text-xs">{l}</Label>
                    <Input id={k} type="number" step="0.5" value={form[k]} onChange={(e) => { setDirty(true); setForm((f) => ({ ...f, [k]: e.target.value })); }} />
                  </div>
                ))}
              </div>
              <Button className="w-full" onClick={() => void salvar()} disabled={saving || !config}>
                {saving && <Loader2 className="animate-spin" />}Salvar Parâmetros
              </Button>
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Disparo imediato</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                  <CmdBtn label="Congelar" icon={<Snowflake />} cls="text-mode-cold" disabled={!!pendente || !config} onClick={() => void updateConfig({ comando_manual_pendente: "CONGELAR" })} />
                  <CmdBtn label="Esquentar" icon={<Flame />} cls="text-mode-hot" disabled={!!pendente || !config} onClick={() => void updateConfig({ comando_manual_pendente: "ESQUENTAR" })} />
                  <CmdBtn label="Desumidificar" icon={<Wind />} cls="text-mode-dry" disabled={!!pendente || !config} onClick={() => void updateConfig({ comando_manual_pendente: "DESUMIDIFICAR" })} />
                  <CmdBtn label="Desligar" icon={<Power />} cls="text-destructive" disabled={!!pendente || !config} onClick={() => void updateConfig({ comando_manual_pendente: "DESLIGAR" })} />
                </div>
                {pendente && (
                  <div className="flex items-center gap-2 rounded-md border border-mode-hot/40 bg-mode-hot/10 p-2 text-sm text-mode-hot">
                    <Loader2 className="size-4 animate-spin" /> {pendente}: Aguardando execução pelo ESP32...
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </section>

        <Card className="border-border/60 bg-card/60">
          <CardHeader><CardTitle className="text-base">Histórico de Acionamentos IR</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Data/Hora</TableHead><TableHead>Comando</TableHead><TableHead>Origem</TableHead>
                <TableHead className="text-right">Temp. (°C)</TableHead><TableHead className="text-right">Umidade (%)</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {eventos.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Nenhum acionamento registrado</TableCell></TableRow>}
                {eventos.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="whitespace-nowrap">{dt(e.created_at)}</TableCell>
                    <TableCell><Badge variant="outline" className={modoClass[e.comando] ?? ""}>{e.comando}</Badge></TableCell>
                    <TableCell><Badge variant={e.origem === "MANUAL" ? "default" : "secondary"}>{e.origem}</Badge></TableCell>
                    <TableCell className="text-right tabular-nums">{fmt(e.temperatura_gatilho)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt(e.umidade_gatilho)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <Card className="border-border/60 bg-card/60">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
        <span className="text-primary [&_svg]:size-4">{icon}</span>
      </CardHeader>
      <CardContent><p className="text-3xl font-semibold tabular-nums">{value}</p></CardContent>
    </Card>
  );
}

function CmdBtn({ label, icon, cls, disabled, onClick }: { label: string; icon: React.ReactNode; cls: string; disabled: boolean; onClick: () => void }) {
  return (
    <Button variant="outline" className="h-auto flex-col gap-1 py-3 text-xs" disabled={disabled} onClick={onClick}>
      <span className={cls}>{icon}</span>{label}
    </Button>
  );
}
