import { KoshMark } from "./ui/Illustrations";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-xl font-bold tracking-tight ${className}`}>
      <KoshMark size={28} />
      Kosh
    </span>
  );
}
