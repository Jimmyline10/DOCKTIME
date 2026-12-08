"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LogIn, LogOut } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { gateRegisterAction } from "../actions";

/** Botón grande de portería: registrar ingreso o salida del vehículo. */
export function GateRegisterButton({ id, action, plate }: { id: string; action: "arrive" | "exit"; plate: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const arrive = action === "arrive";

  return (
    <Button
      type="button"
      loading={pending}
      onClick={() =>
        start(async () => {
          const res = await gateRegisterAction(id, action);
          if (!res.ok) {
            toast.error(res.error);
            router.refresh();
            return;
          }
          navigator.vibrate?.(60);
          toast.success(arrive ? `Ingreso registrado · ${plate}` : `Salida registrada · ${plate}`);
          router.refresh();
        })
      }
      className={arrive ? "h-14 w-full !bg-emerald-600 text-[16px] font-bold hover:!bg-emerald-700" : "h-14 w-full text-[16px] font-bold"}
    >
      {arrive ? <LogIn className="h-5 w-5" /> : <LogOut className="h-5 w-5" />}
      {arrive ? "Registrar ingreso" : "Registrar salida"}
    </Button>
  );
}
