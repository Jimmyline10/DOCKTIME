"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Result } from "@/shared/lib/result";
import { Button, type ButtonProps } from "./button";

/** Botón que ejecuta una server action y muestra el resultado. */
export function ActionButton({
  action,
  success,
  confirm,
  ...props
}: Omit<ButtonProps, "onClick"> & { action: () => Promise<Result<unknown>>; success: string; confirm?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      {...props}
      loading={pending}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const res = await action();
          if (res.ok) {
            toast.success(success);
            router.refresh();
          } else toast.error(res.error);
        });
      }}
    />
  );
}
