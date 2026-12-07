import type { Metadata } from "next";
import Link from "next/link";
import { Clock3, SlidersHorizontal, Tags, Warehouse, Settings } from "lucide-react";
import {
  CategoriesEditor,
  DocksEditor,
  SettingsEditor,
  TimeSlotsEditor,
} from "@/modules/catalog/presentation/components/catalog-editors";
import { cn } from "@/shared/lib/utils";
import { getContainer } from "@/shared/server/container";
import { requireAdmin } from "@/shared/server/session";
import { Card, CardHeader, PageHeader } from "@/shared/ui/primitives";

export const metadata: Metadata = { title: "Configuración" };

const TABS = [
  { key: "espacios", label: "Espacios / Andenes", icon: Warehouse, subtitle: "Puntos de descarga disponibles para programar" },
  { key: "horarios", label: "Horarios", icon: Clock3, subtitle: "Bloques horarios de recepción" },
  { key: "categorias", label: "Categorías", icon: Tags, subtitle: "Categorías de mercadería" },
  { key: "parametros", label: "Parámetros", icon: SlidersHorizontal, subtitle: "Reglas de negocio del agendamiento" },
] as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdmin();
  const { tab: raw } = await searchParams;
  const tab = TABS.find((t) => t.key === raw) ?? TABS[0];
  const { catalog } = await getContainer();

  const [docks, slots, categories, settings] = await Promise.all([
    catalog.docks(false),
    catalog.timeSlots(false),
    catalog.categories(false),
    catalog.settings(),
  ]);

  return (
    <>
      <PageHeader icon={<Settings className="h-6 w-6" />} title="Configuración" description="Parámetros operativos del centro de recepción." />
      <div className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/configuracion?tab=${t.key}`}
            className={cn(
              "flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-bold uppercase tracking-wide transition",
              tab.key === t.key ? "border-brand-500/60 bg-brand-500/15 text-white" : "border-ink-600 bg-ink-850 text-slate-400 hover:text-slate-200",
            )}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </Link>
        ))}
      </div>
      <Card>
        <CardHeader icon={<tab.icon className="h-4 w-4" />} title={tab.label} subtitle={tab.subtitle} />
        <div className="p-5">
          {tab.key === "espacios" && <DocksEditor docks={docks} />}
          {tab.key === "horarios" && <TimeSlotsEditor slots={slots} />}
          {tab.key === "categorias" && <CategoriesEditor categories={categories} />}
          {tab.key === "parametros" && <SettingsEditor settings={settings} />}
        </div>
      </Card>
    </>
  );
}
