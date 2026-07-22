"use client";

import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

// Mirrors the Chakra `textareaRecipe` from src/theme.ts (gray.500 border, blue
// focus ring via --ring, sizes sm | md | lg).
const appTextareaVariants = cva("border-[#718096]", {
  variants: {
    size: {
      sm: "text-sm md:text-sm",
      md: "text-base md:text-base",
      lg: "text-lg md:text-lg",
    },
  },
  defaultVariants: {
    size: "md",
  },
});

export type AppTextareaProps = Omit<ComponentProps<"textarea">, "size"> &
  VariantProps<typeof appTextareaVariants>;

export default function AppTextarea({
  className,
  size,
  ...props
}: AppTextareaProps) {
  return (
    <Textarea
      data-slot="app-textarea"
      className={cn(appTextareaVariants({ size }), className)}
      {...props}
    />
  );
}

export { appTextareaVariants };
