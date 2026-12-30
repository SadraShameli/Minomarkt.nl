import { Drawing } from '~/components/drawings/drawing';

const LINES = [136, 268, 400, 532, 664] as const;
const GRAIN =
    'M60 250v90M200 120v150M200 560v110M335 90v70M335 600v120M470 70v100M470 640v80M600 130v120M600 540v130M725 300v150';

export function TableTop({ className }: { readonly className?: string }) {
    return (
        <Drawing className={className} viewBox="0 0 800 800">
            <circle cx="400" cy="400" fill="var(--color-primary-800)" r="400" />
            <circle cx="400" cy="400" fill="var(--color-primary-600)" r="386" />
            <circle cx="400" cy="400" fill="var(--color-primary-500)" r="372" />
            <path
                d="M28 400a372 372 0 0 1 108-262v524A372 372 0 0 1 28 400M268 52a372 372 0 0 1 132-24v744a372 372 0 0 1-132-24zM532 52a372 372 0 0 1 132 86v524a372 372 0 0 1-132 86z"
                fill="var(--color-primary-400)"
                opacity=".55"
            />
            {LINES.map((x) => {
                const half = Math.sqrt(372 ** 2 - (x - 400) ** 2);
                return (
                    <path
                        d={`M${x} ${Math.round(400 - half)}V${Math.round(400 + half)}`}
                        key={x}
                        stroke="var(--color-primary-600)"
                        strokeWidth="5"
                    />
                );
            })}
            <path
                d={GRAIN}
                opacity=".6"
                stroke="var(--color-primary-600)"
                strokeLinecap="round"
                strokeWidth="4"
            />
        </Drawing>
    );
}
