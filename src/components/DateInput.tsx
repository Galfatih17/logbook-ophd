import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function openPicker(input: HTMLInputElement) {
  try {
    input.showPicker?.();
  } catch {
    // Keyboard focus or unsupported WebViews can reject showPicker.
    // Keep the native control usable in those environments.
  }
}

export function DateInput({ className, onClick, onFocus, ...props }: ComponentProps<typeof Input>) {
  return (
    <Input
      {...props}
      className={cn("date-picker-input min-w-0 max-w-full pr-3", className)}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) openPicker(event.currentTarget);
      }}
      onFocus={(event) => {
        onFocus?.(event);
        if (!event.defaultPrevented) openPicker(event.currentTarget);
      }}
    />
  );
}
