import type { Metadata } from "next";
import Link from "next/link";
import { Clock3, SlidersHorizontal, Tags, Warehouse } from "lucide-react";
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
  { key: "espacios", label: "Andenes", icon: Warehouse, subtitle: "Puntos de descarga disponibles para programar" },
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
      <PageHeader title="Configuración" description="Parámetros operativos del centro de recepción." />
      <nav className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200" aria-label="Secciones de configuración">
        {TABS.map((t) => {
          const active = tab.key === t.key;
          return (
            <Link
              key={t.key}
              href={`/configuracion?tab=${t.key}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13px] font-medium transition-colors",
                active ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800",
              )}
            >
              <t.icon className="h-4 w-4" /> {t.label}
            </Link>
          );
        })}
      </nav>
      <Card>
        <CardHeader title={tab.label} subtitle={tab.subtitle} />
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
