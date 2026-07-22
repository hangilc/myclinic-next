"use client";

import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Mirrors the Chakra `buttonRecipe` from src/theme.ts so callers keep the same
// variant/size names (primary | default | outline; xs | sm | md | lg).
const appButtonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-md font-medium whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary:
          "bg-[#3182ce] text-white hover:bg-[#2b6cb0] active:bg-[#2c5282]", // blue.500/600/700
        default:
          "border border-gray-400 bg-white text-gray-700 hover:border-gray-500 hover:bg-gray-50 active:bg-gray-100",
        outline:
          "border border-gray-300 bg-transparent text-gray-700 hover:bg-gray-50 active:bg-gray-100",
        danger:
          "bg-[#e53e3e] text-white hover:bg-[#c53030] active:bg-[#9b2c2c]", // red.500/600/700
      },
      size: {
        xs: "h-6 px-2 text-xs",
        sm: "h-8 px-3 text-sm",
        md: "h-10 px-4 text-base",
        lg: "h-12 px-6 text-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  }
);

export type AppButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof appButtonVariants> & {
    /** When true, disables the button and shows a spinner (mirrors Chakra Button `loading`). */
    loading?: boolean;
  };

export default function AppButton({
  className,
  variant,
  size,
  loading,
  disabled,
  children,
  ...props
}: AppButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="app-button"
      className={cn(appButtonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="animate-spin" size={16} /> : children}
    </ButtonPrimitive>
  );
}

export { appButtonVariants };
