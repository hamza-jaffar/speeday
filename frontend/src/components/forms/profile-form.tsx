import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, LoaderCircle, Mail, Save, UserRound } from "lucide-react";
import { useForm } from "react-hook-form";

import FormInput from "@/components/forms/form-input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { extractApiError } from "@/lib/axios";
import {
  profileSchema,
  type ProfileFormValues,
} from "@/schemas/profile.schema";
import { profileService } from "@/services/profile.service";
import type { AuthUser } from "@/types/auth";

interface ProfileFormProps {
  user: AuthUser;
  onUpdated?: (user: AuthUser) => void;
}

export default function ProfileForm({ user, onUpdated }: ProfileFormProps) {
  const { refreshAuth } = useAuth();
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user.name,
      email: user.email,
    },
  });

  useEffect(() => {
    reset({
      name: user.name,
      email: user.email,
    });
  }, [user.name, user.email, reset]);

  const onSubmit = async (values: ProfileFormValues) => {
    setFormError("");
    setSuccessMessage("");

    try {
      const updatedUser = await profileService.updateProfile(values);
      reset({
        name: updatedUser.name,
        email: updatedUser.email,
      });
      await refreshAuth();
      onUpdated?.(updatedUser);
      setSuccessMessage("Personal profile updated successfully.");
    } catch (error) {
      const apiError = extractApiError<keyof ProfileFormValues>(
        error,
        "Unable to update profile. Please try again.",
      );

      for (const [field, message] of Object.entries(apiError.fieldErrors)) {
        if (message) {
          setError(field as keyof ProfileFormValues, { message });
        }
      }

      setFormError(apiError.message);
    }
  };

  return (
    <div className="space-y-4">
      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {formError}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
        >
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormInput
            id="profile_name"
            label="Full Name"
            placeholder="Your full name"
            leftIcon={<UserRound size={17} />}
            error={errors.name?.message}
            maxLength={150}
            autoComplete="name"
            {...register("name")}
          />

          <FormInput
            id="profile_email"
            label="Email Address"
            type="email"
            placeholder="you@example.com"
            leftIcon={<Mail size={17} />}
            error={errors.email?.message}
            maxLength={191}
            autoComplete="email"
            {...register("email")}
          />
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            disabled={isSubmitting || !isDirty}
            className="h-11 w-full rounded-xl sm:w-auto sm:px-6"
          >
            {isSubmitting ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}
            <span>{isSubmitting ? "Saving..." : "Save Profile"}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
