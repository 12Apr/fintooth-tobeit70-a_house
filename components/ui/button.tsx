import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 select-none",
  { variants: {
      variant: { primary: "bg-primary-600 text-white shadow-sm hover:bg-primary-700", soft: "bg-primary-100 text-primary-800 hover:bg-primary-200",
        outline: "border border-line bg-white text-ink hover:bg-primary-50", ghost: "text-ink-soft hover:bg-primary-50 hover:text-ink",
        danger: "bg-danger text-white hover:opacity-90", light: "bg-white text-primary-800 shadow-sm hover:bg-primary-50" },
      size: { sm: "h-9 px-3 text-sm", md: "h-11 px-4 text-[15px]", lg: "h-12 px-6 text-base", icon: "h-11 w-11" } },
    defaultVariants: { variant: "primary", size: "md" } });
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, type = "button", ...p }, ref) => (
  <button ref={ref} type={type} className={cn(buttonVariants({ variant, size }), className)} {...p} />));
Button.displayName = "Button";
