import { Search, X } from 'lucide-react';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
}

export function SearchInput({ value, onChange }: SearchInputProps) {
  return (
    <div className="relative w-full sm:w-80">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
      <input
        type="text"
        maxLength={100}
        enterKeyHint="search"
        aria-label="Search lessons"
        placeholder="Search lessons"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full rounded-lg border-2 border-line bg-surface px-12 text-base placeholder:text-muted"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Clear search" className="absolute right-0.5 top-0.5 grid h-11 w-11 place-items-center text-muted">
          <X className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
