import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const buttonVariants = cva("inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:pointer-events-none disabled:opacity-50", {
  variants: {
    variant: { default: "bg-sea text-white hover:bg-teal-800", outline: "border border-slate-200 bg-white text-ink hover:bg-slate-50", ghost: "text-ink hover:bg-slate-100" },
    size: { default: "h-10 px-4 py-2", sm: "h-9 rounded-lg px-3", lg: "h-12 rounded-xl px-6" }
  },
  defaultVariants: { variant: "default", size: "default" }
});
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}
export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}