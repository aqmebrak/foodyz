import { Search } from "lucide-react";

interface ListSearchProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
}

export function ListSearch({ value, onChange, label }: ListSearchProps) {
  return (
    <div className="relative mb-4">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
        className="h-11 w-full rounded-lg border border-control bg-card pl-11 pr-3 text-base text-ink outline-none placeholder:text-muted-foreground focus-visible:border-basil focus-visible:ring-[3px] focus-visible:ring-basil/30"
      />
    </div>
  );
}
