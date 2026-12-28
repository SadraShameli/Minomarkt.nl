import { Drawing, type DrawingProps } from './drawing';

export function Magnifier({ className }: DrawingProps) {
    return (
        <Drawing className={className} viewBox="0 0 300 300">
            <g>
                <path
                    d="M190 190l22 22"
                    stroke="var(--color-primary-300)"
                    strokeLinecap="round"
                    strokeWidth="22"
                />
                <path
                    d="M216 216l56 56"
                    stroke="var(--color-primary-500)"
                    strokeLinecap="round"
                    strokeWidth="42"
                />
                <path
                    d="M232 214l54 54"
                    stroke="var(--color-primary-400)"
                    strokeLinecap="round"
                    strokeWidth="8"
                />
            </g>
            <circle cx="118" cy="118" fill="var(--color-primary-600)" r="106" />
            <circle cx="118" cy="118" fill="var(--color-primary-100)" r="90" />
        </Drawing>
    );
}
