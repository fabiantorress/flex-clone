import { cn } from "../../../lib/utils";
import { PANEL_V2_PATH, panelVariant } from "../../../lib/panelVariant";

/** Selector para comparar el diseño actual (igual a Flex) con la propuesta. */
export function VariantSwitch() {
  const variant = panelVariant();
  const link = (href: string, label: string, active: boolean) => (
    <a
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "rounded px-2.5 py-1 text-xs transition",
        active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </a>
  );
  return (
    <div className="flex items-center justify-end gap-2 px-4 pt-2 sm:px-6">
      <span className="text-[11px] text-muted-foreground">Comparar diseño:</span>
      <div className="flex rounded-md border border-border p-0.5">
        {link("/", "Actual (Flex)", variant === "current")}
        {link(PANEL_V2_PATH, "Propuesta", variant === "v2")}
      </div>
    </div>
  );
}
