import { Drawing, type DrawingProps } from './drawing';

export function Ayran({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <path
                d="M38 42h84l-9 102c-1 7-6 11-13 11H60c-7 0-12-4-13-11z"
                fill="var(--color-primary-50)"
            />
            <path
                d="M104 42h18l-9 102c-1 7-6 11-13 11h-8c8-30 12-70 12-113z"
                fill="var(--color-primary-200)"
            />
            <path d="M41 78h78l-4 44H45z" fill="var(--color-primary-500)" />
            <rect
                fill="var(--color-primary-300)"
                height="18"
                rx="9"
                width="100"
                x="30"
                y="26"
            />
            <rect
                fill="var(--color-primary-100)"
                height="10"
                rx="5"
                width="100"
                x="30"
                y="26"
            />
            <path
                d="M56 100q8-10 16 0t16 0 16 0"
                fill="none"
                stroke="var(--color-white)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="6"
            />
        </Drawing>
    );
}
