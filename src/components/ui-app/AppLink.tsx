"use client";

import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Mirrors the Chakra `linkRecipe` from src/theme.ts (color #007bff, pointer,
// no select; plain = underline on hover, underline = always underlined).
const appLinkVariants = cva(
  "text-[#007bff] cursor-pointer select-none break-keep",
  {
    variants: {
      variant: {
        plain: "hover:underline hover:underline-offset-[3px]",
        underline: "underline underline-offset-[3px]",
      },
      size: {
        xs: "h-6 px-2 text-xs",
        sm: "h-8 px-3 text-sm",
        md: "h-10 px-4 text-base",
        lg: "h-12 px-6 text-lg",
      },
    },
    defaultVariants: {
      variant: "plain",
    },
  },
);

export type AppLinkProps = ComponentProps<"a"> &
  VariantProps<typeof appLinkVariants>;

export default function AppLink({
  className,
  variant,
  ...props
}: AppLinkProps) {
  return (
    <a
      data-slot="app-link"
      className={cn(appLinkVariants({ variant }), className)}
      {...props}
    />
  );
}

export { appLinkVariants };
