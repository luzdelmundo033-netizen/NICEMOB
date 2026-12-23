import { Star } from 'lucide-react';

export function StarDisplay({ rating, size = 'sm' }: { rating: number; size?: 'xs' | 'sm' | 'md' }) {
  const cls = {
    xs: 'w-3 h-3',
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
  }[size];

  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`Calificación de ${rating.toFixed(1)} sobre 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((idx) => {
        const filled = rating >= idx - 0.25;
        return (
          <Star
            key={idx}
            className={`${cls} ${
              filled ? 'fill-[#E59500] text-[#E59500]' : 'fill-slate-100 text-slate-300'
            }`}
            strokeWidth={1.8}
          />
        );
      })}
    </div>
  );
}

export function StarPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Selecciona una calificación">
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= value;
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} ${star === 1 ? 'estrella' : 'estrellas'}`}
            onClick={() => onChange(star)}
            className="flex h-10 w-10 items-center justify-center rounded-xl transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-[#0B63F6]"
          >
            <Star
              className={`h-6 w-6 transition-colors ${
                active ? 'fill-[#E59500] text-[#E59500]' : 'fill-slate-100 text-slate-300 hover:text-slate-400'
              }`}
              strokeWidth={1.8}
            />
          </button>
        );
      })}
      <span className="ml-2 text-sm font-medium tabular-nums text-[#52627A]">
        {value} de 5
      </span>
    </div>
  );
}
