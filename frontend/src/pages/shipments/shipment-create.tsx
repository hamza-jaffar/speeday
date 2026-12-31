import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import ShipmentForm from "@/components/forms/shipment-form";
import { Button } from "@/components/ui/button";

export default function ShipmentCreatePage() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-foreground sm:text-3xl">
            Create Shipment
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Book a single parcel shipment and generate its tracking number and
            Air Waybill.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => navigate("/shipments")}
          className="h-10 rounded-md px-4"
        >
          <ArrowLeft size={16} />
          <span>Back to Shipments</span>
        </Button>
      </div>

      <ShipmentForm
        onSuccess={(shipment) => navigate(`/shipments/${shipment.id}`)}
        onCancel={() => navigate("/shipments")}
      />
    </div>
  );
}
