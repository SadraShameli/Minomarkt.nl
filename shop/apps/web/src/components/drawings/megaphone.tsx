import { Drawing, type DrawingProps } from './drawing';

export function Megaphone({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="130"
            viewBox="18 0 173 130"
            width="173"
        >
            <path
                d="M66 78l12 40q2 7 10 6l10-2q6-1 4-8l-11-38z"
                fill="var(--color-primary-800)"
            />
            <path
                d="M34 44q-14 3-15 20t12 20l48-1 1-42z"
                fill="var(--color-primary-600)"
                transform="translate(0 5)"
            />
            <path
                d="M34 44q-14 3-15 20t12 20l48-1 1-42z"
                fill="var(--color-primary-900)"
            />
            <path
                d="M78 41q30-7 58-30 7-5 8 4l3 96q0 9-8 4-30-22-62-31z"
                fill="var(--color-primary-600)"
                transform="translate(0 5)"
            />
            <path
                d="M78 41q30-7 58-30 7-5 8 4l3 96q0 9-8 4-30-22-62-31z"
                fill="var(--color-primary-400)"
            />
            <path
                d="M80 46q28-6 54-26l1 22q-30 14-55 15z"
                fill="var(--color-primary-300)"
            />
            <path
                d="M138 10q9 0 12 52t-6 55q-9-1-12-52t6-55z"
                fill="var(--color-primary-800)"
            />
            <path
                d="M30 54q-5 4-4 14"
                fill="none"
                stroke="var(--color-primary-600)"
                strokeLinecap="round"
                strokeWidth="4"
            />
            <g
                fill="none"
                stroke="var(--color-primary-500)"
                strokeLinecap="round"
                strokeWidth="7"
            >
                <path d="M164 44q7 18 1 38" />
                <path d="M179 32q13 30 2 62" />
            </g>
        </Drawing>
    );
}
