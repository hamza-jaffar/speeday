import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  leftIcon?: React.ReactNode;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    { label, error, leftIcon, type = "text", className = "", ...props },
    ref,
  ) => {
    const [showPassword, setShowPassword] = useState(false);

    const isPassword = type === "password";
    const inputType = isPassword ? (showPassword ? "text" : "password") : type;

    return (
      <div className="w-full space-y-2">
        <label
          htmlFor={props.id}
          className="block text-sm font-semibold text-[#252525]"
        >
          {label}
        </label>

        <div
          className={`flex h-10 items-center gap-3 rounded-xl border bg-white px-4 transition-all
                    ${
                      error
                        ? "border-red-400 focus-within:ring-2 focus-within:ring-red-100"
                        : "border-gray-200 focus-within:border-[#EB6119] focus-within:ring-2 focus-within:ring-orange-100"
                    }`}
        >
          {leftIcon && (
            <span className="shrink-0 text-gray-400">{leftIcon}</span>
          )}

          <input
            ref={ref}
            type={inputType}
            className={`min-w-0 flex-1 bg-transparent text-sm text-[#111111] outline-none placeholder:text-gray-400 ${className}`}
            {...props}
          />

          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="text-gray-400 cursor-pointer transition hover:text-[#EB6119]"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          )}
        </div>

        {error && <p className="text-xs text-red-500">{error}</p>}
      </div>
    );
  },
);

Input.displayName = "Input";

export default Input;
