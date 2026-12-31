import { Clock } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import AuthLayout from "@/layouts/auth-layout";

export default function PendingApprovalPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleBackToLogin = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <AuthLayout>
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Clock size={24} />
        </div>

        <h1 className="text-2xl font-bold tracking-[-0.03em] text-foreground">
          Account pending approval
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Your merchant account has been registered and is currently awaiting
          administrator approval. You will be able to sign in once it is
          activated.
        </p>

        <Button
          type="button"
          variant="outline"
          onClick={() => void handleBackToLogin()}
          className="mt-6 h-11 w-full rounded-xl"
        >
          Back to sign in
        </Button>
      </div>
    </AuthLayout>
  );
}
