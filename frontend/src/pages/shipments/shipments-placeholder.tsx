import { Package } from "lucide-react";

interface ShipmentsPlaceholderPageProps {
  title: string;
  description: string;
}

export default function ShipmentsPlaceholderPage({
  title,
  description,
}: ShipmentsPlaceholderPageProps) {
  return (
    <div className="rounded-2xl border border-[#EAE5DE] bg-white p-8 text-center shadow-[0_6px_20px_rgba(47,37,26,.04)]">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-brand-orange">
        <Package size={24} />
      </div>
      <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#171717]">
        {title}
      </h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#858078]">
        {description}
      </p>
    </div>
  );
}
