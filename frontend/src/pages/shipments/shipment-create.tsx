import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import ShipmentForm from "@/components/forms/shipment-form";
import { Button } from "@/components/ui/button";
import Heading from "@/components/ui/heading";

export default function ShipmentCreatePage() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="Create Shipment"
          description="Book a single parcel shipment and generate its tracking number and
            Air Waybill."
        />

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
        onSuccess={(shipment) =>
          navigate(`/shipments/${shipment.tracking_number}`)
        }
        onCancel={() => navigate("/shipments")}
      />
    </div>
  );
}
