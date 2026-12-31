import { Package } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

interface ShipmentsPlaceholderPageProps {
  title: string;
  description: string;
}

export default function ShipmentsPlaceholderPage({
  title,
  description,
}: ShipmentsPlaceholderPageProps) {
  return (
    <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
      <CardContent className="p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <Package size={24} />
        </div>
        <h1 className="text-2xl font-bold tracking-[-0.03em] text-foreground">
          {title}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          {description}
        </p>
      </CardContent>
    </Card>
  );
}
