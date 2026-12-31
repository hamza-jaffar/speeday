import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, LoaderCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import FormInput from "@/components/forms/form-input";
import { Button } from "@/components/ui/button";
import { extractApiError } from "@/lib/axios";
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from "@/schemas/profile.schema";
import { profileService } from "@/services/profile.service";

export default function ChangePasswordForm() {
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      current_password: "",
      new_password: "",
      new_password_confirmation: "",
    },
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    setFormError("");
    try {
      await profileService.changePassword(values);
      reset();
      toast.success("Password changed successfully.");
    } catch (err) {
      const normalized = extractApiError<keyof ChangePasswordFormValues>(
        err,
        "Failed to change password.",
      );
      setFormError(normalized.message);
      Object.entries(normalized.fieldErrors).forEach(([field, message]) => {
        if (message) {
          setError(field as keyof ChangePasswordFormValues, { message });
        }
      });
      toast.error(normalized.message);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {formError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {formError}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <FormInput
          id="current_password"
          type="password"
          label="Current Password"
          placeholder="Enter current password"
          error={errors.current_password?.message}
          {...register("current_password")}
        />
        <FormInput
          id="new_password"
          type="password"
          label="New Password"
          placeholder="At least 8 characters"
          error={errors.new_password?.message}
          {...register("new_password")}
        />
        <FormInput
          id="new_password_confirmation"
          type="password"
          label="Confirm New Password"
          placeholder="Re-enter new password"
          error={errors.new_password_confirmation?.message}
          {...register("new_password_confirmation")}
        />
      </div>

      <div className="flex justify-end pt-1">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-10 rounded-md px-5 font-semibold"
        >
          {isSubmitting ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : (
            <KeyRound size={16} />
          )}
          <span>Update Password</span>
        </Button>
      </div>
    </form>
  );
}
