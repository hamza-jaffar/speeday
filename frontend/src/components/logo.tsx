export default function Logo({ className }: { className?: string }) {
  return (
    <div className={`font-black italic tracking-tight ${className}`}>
      SPEED<span className="text-brand-orange">AY.</span>
    </div>
  );
}
