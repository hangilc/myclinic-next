"use client";

import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Mirrors the Chakra `inputRecipe` from src/theme.ts (gray.500 border, blue
// focus ring via --ring, sizes sm | md | lg). Native `size` attr is dropped in
// favour of the recipe size, matching the Chakra component.
const appInputVariants = cva("border-[#718096]", {
  variants: {
    size: {
      sm: "h-8 text-sm",
      md: "h-10 text-base",
      lg: "h-12 text-lg",
    },
  },
  defaultVariants: {
    size: "md",
  },
});

export type AppInputProps = Omit<ComponentProps<"input">, "size"> &
  VariantProps<typeof appInputVariants>;

export default function AppInput({ className, size, ...props }: AppInputProps) {
  return (
    <Input
      data-slot="app-input"
      className={cn(appInputVariants({ size }), className)}
      {...props}
    />
  );
}

export { appInputVariants };
