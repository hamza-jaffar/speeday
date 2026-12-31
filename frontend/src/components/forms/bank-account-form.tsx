import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import FormInput from "@/components/forms/form-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { extractApiError } from "@/lib/axios";
import {
  bankAccountSchema,
  type BankAccountFormValues,
} from "@/schemas/finance.schema";
import { financeService } from "@/services/finance.service";
import type { BankAccount } from "@/types/finance";

interface BankAccountFormProps {
  onSuccess: (account: BankAccount) => void;
  onCancel?: () => void;
}

export default function BankAccountForm({
  onSuccess,
  onCancel,
}: BankAccountFormProps) {
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BankAccountFormValues>({
    resolver: zodResolver(bankAccountSchema),
    defaultValues: {
      bank_name: "",
      account_title: "",
      account_number: "",
      iban: "",
      branch_name: "",
      branch_code: "",
      is_default: false,
    },
  });

  const isDefault = watch("is_default") ?? false;

  const onSubmit = async (values: BankAccountFormValues) => {
    setFormError("");
    try {
      const account = await financeService.createBankAccount({
        bank_name: values.bank_name,
        account_title: values.account_title,
        account_number: values.account_number,
        iban: values.iban || undefined,
        branch_name: values.branch_name || undefined,
        branch_code: values.branch_code || undefined,
        is_default: values.is_default,
      });
      toast.success("Bank account added successfully.");
      onSuccess(account);
    } catch (err) {
      const normalized = extractApiError<keyof BankAccountFormValues>(
        err,
        "Failed to add bank account.",
      );
      setFormError(normalized.message);
      Object.entries(normalized.fieldErrors).forEach(([field, message]) => {
        if (message) {
          setError(field as keyof BankAccountFormValues, { message });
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

      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput
          id="bank_name"
          label="Bank Name"
          placeholder="e.g. Meezan Bank"
          error={errors.bank_name?.message}
          {...register("bank_name")}
        />
        <FormInput
          id="account_title"
          label="Account Title"
          placeholder="e.g. Degvora Enterprises"
          error={errors.account_title?.message}
          {...register("account_title")}
        />
        <FormInput
          id="account_number"
          label="Account Number"
          placeholder="Enter full account number"
          error={errors.account_number?.message}
          {...register("account_number")}
        />
        <FormInput
          id="iban"
          label="IBAN (Optional)"
          placeholder="e.g. PK36MEZN0002190101234567"
          error={errors.iban?.message}
          {...register("iban")}
        />
        <FormInput
          id="branch_name"
          label="Branch Name (Optional)"
          placeholder="e.g. Gulberg III Branch"
          error={errors.branch_name?.message}
          {...register("branch_name")}
        />
        <FormInput
          id="branch_code"
          label="Branch Code (Optional)"
          placeholder="e.g. 0219"
          error={errors.branch_code?.message}
          {...register("branch_code")}
        />
      </div>

      <div className="flex items-center gap-2 pt-1">
        <Checkbox
          id="is_default"
          checked={isDefault}
          onCheckedChange={(checked) => setValue("is_default", Boolean(checked))}
        />
        <Label htmlFor="is_default" className="cursor-pointer text-xs">
          Set as default payout bank account
        </Label>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="h-10 rounded-md px-4"
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-10 rounded-md px-5 font-semibold"
        >
          {isSubmitting && <LoaderCircle size={16} className="animate-spin" />}
          <span>Add Bank Account</span>
        </Button>
      </div>
    </form>
  );
}
