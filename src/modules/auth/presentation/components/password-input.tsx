"use client";
import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Input } from "@/shared/ui/form";

export function PasswordInput({ className, segmented, ...props }: React.ComponentProps<typeof Input>) {
  const [show, setShow] = useState(false);
  const toggle = (
    <button
      type="button"
      tabIndex={-1}
      onClick={() => setShow((s) => !s)}
      className={cn("flex items-center text-slate-400 hover:text-slate-700", segmented ? "h-full w-12 justify-center" : "absolute inset-y-0 right-3")}
      aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
    >
      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  );

  if (segmented) {
    return <Input {...props} segmented type={show ? "text" : "password"} icon={<Lock />} trailing={toggle} className={className} />;
  }
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} icon={<Lock className="h-4 w-4" />} className={cn("pr-10", className)} />
      {toggle}
    </div>
  );
}
