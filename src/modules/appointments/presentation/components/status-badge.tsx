import { Badge } from "@/shared/ui/primitives";
import { STATUS_META, type AppointmentStatus } from "../../domain/appointment";

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const meta = STATUS_META[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
