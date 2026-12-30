import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    children: ReactNode;
    loading?: boolean;
    variant?: "primary" | "secondary" | "outline";
}

export default function Button({
    children,
    loading = false,
    variant = "primary",
    disabled,
    className = "",
    type = "button",
    ...props
}: ButtonProps) {

    const variants = {
        primary:
            "bg-[#EB6119] text-white hover:bg-[#d65310] shadow-sm shadow-orange-200",
        secondary:
            "bg-[#111111] text-white hover:bg-[#292929]",
        outline:
            "border border-gray-200 bg-white text-[#111111] hover:bg-gray-50",
    };

    return (
        <button
            type={type}
            disabled={disabled || loading}
            className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
            {...props}
        >
            {loading && <LoaderCircle size={18} className="animate-spin" />}

            {children}
        </button>
    );
}