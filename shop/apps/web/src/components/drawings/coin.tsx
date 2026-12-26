import { Drawing, type DrawingProps } from './drawing';

export function Coin({ className }: DrawingProps) {
    return (
        <Drawing className={className} viewBox="0 0 160 160">
            <ellipse
                cx="84"
                cy="86"
                fill="var(--color-primary-800)"
                rx="70"
                ry="70"
            />
            <ellipse
                cx="76"
                cy="76"
                fill="var(--color-primary-500)"
                rx="70"
                ry="70"
            />
            <ellipse
                cx="76"
                cy="76"
                fill="var(--color-primary-300)"
                rx="54"
                ry="54"
            />
            <path
                d="M76.00 42.00L87.17 64.63L112.14 68.26L94.07 85.87L98.34 110.74L76.00 99.00L53.66 110.74L57.93 85.87L39.86 68.26L64.83 64.63Z"
                fill="var(--color-white)"
            />
            <path
                d="M30 52q8-16 22-24"
                fill="none"
                stroke="var(--color-primary-100)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="6"
            />
        </Drawing>
    );
}
