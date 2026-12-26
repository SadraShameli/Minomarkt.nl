import { Drawing, type DrawingProps } from './drawing';

export function Can({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <path
                d="M44 26c2-8 10-12 18-12h36c8 0 16 4 18 12l6 12H38z"
                fill="var(--color-primary-300)"
            />
            <ellipse
                cx="80"
                cy="19"
                fill="var(--color-primary-100)"
                rx="28"
                ry="6"
            />
            <ellipse
                cx="84"
                cy="18"
                fill="var(--color-primary-400)"
                rx="9"
                ry="3"
            />
            <rect
                fill="var(--color-primary-600)"
                height="108"
                rx="10"
                width="84"
                x="38"
                y="34"
            />
            <path
                d="M102 34h10c6 0 10 4 10 10v88c0 6-4 10-10 10h-10z"
                fill="var(--color-primary-700)"
            />
            <path
                d="M38 98c22-26 52 6 84-26v28c-32 30-60 0-84 26z"
                fill="var(--color-primary-100)"
            />
            <path
                d="M42 140h76l-6 10c-2 4-6 6-10 6H58c-4 0-8-2-10-6z"
                fill="var(--color-primary-300)"
            />
            <circle cx="54" cy="58" fill="var(--color-primary-400)" r="4" />
            <circle cx="68" cy="72" fill="var(--color-primary-400)" r="3" />
            <circle cx="80" cy="54" fill="var(--color-primary-400)" r="3.4" />
        </Drawing>
    );
}
