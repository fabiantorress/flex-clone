import { GripVertical } from "lucide-react";
import type { ComponentProps } from "react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { cn } from "../../lib/utils";

/** Componentes Resizable al estilo shadcn sobre react-resizable-panels. */
export const ResizablePanelGroup = PanelGroup;
export const ResizablePanel = Panel;

/** Separador para arrastrar: línea fina con una zona de agarre más ancha. */
export function ResizableHandle({ className, ...props }: ComponentProps<typeof PanelResizeHandle>) {
  return (
    <PanelResizeHandle
      className={cn(
        "group relative flex w-px items-center justify-center bg-border outline-none transition-colors",
        "after:absolute after:inset-y-0 after:-left-1.5 after:-right-1.5 after:content-['']",
        "hover:bg-link data-[resize-handle-state=drag]:bg-link focus-visible:bg-link",
        className,
      )}
      {...props}
    >
      <span className="z-10 flex h-6 w-3 items-center justify-center rounded-sm border border-border bg-card opacity-0 transition-opacity group-hover:opacity-100 group-data-[resize-handle-state=drag]:opacity-100">
        <GripVertical className="size-3 text-muted-foreground" />
      </span>
    </PanelResizeHandle>
  );
}
