import { Drawing, type DrawingProps } from './drawing';

export function DishBaklava({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <ellipse
                cx="80"
                cy="124"
                fill="var(--color-primary-100)"
                rx="74"
                ry="26"
            />
            <ellipse
                cx="80"
                cy="118"
                fill="var(--color-white)"
                rx="74"
                ry="26"
            />
            <path
                d="M24 92 80 116v28L24 118z"
                fill="var(--color-primary-600)"
            />
            <path
                d="M136 92 80 116v28l56-26z"
                fill="var(--color-primary-700)"
            />
            <path
                d="M80 60 136 92 80 116 24 92z"
                fill="var(--color-primary-300)"
            />
            <path
                d="M26 102l54 24 54-24M26 110l54 24 54-24"
                fill="none"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="3"
            />
            <path d="M46 48 88 66v26L46 74z" fill="var(--color-primary-600)" />
            <path d="M130 48 88 66v26l42-18z" fill="var(--color-primary-700)" />
            <path
                d="M88 24 130 48 88 66 46 48z"
                fill="var(--color-primary-300)"
            />
            <path
                d="M48 57l40 18 40-18M48 65l40 18 40-18"
                fill="none"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="3"
            />
            <ellipse
                cx="78"
                cy="46"
                fill="var(--color-primary-800)"
                rx="4.4"
                ry="2.6"
                transform="rotate(78 78 46)"
            />
            <ellipse
                cx="90"
                cy="40"
                fill="var(--color-primary-800)"
                rx="4.4"
                ry="2.6"
                transform="rotate(90 90 40)"
            />
            <ellipse
                cx="98"
                cy="50"
                fill="var(--color-primary-800)"
                rx="4.4"
                ry="2.6"
                transform="rotate(98 98 50)"
            />
            <ellipse
                cx="88"
                cy="54"
                fill="var(--color-primary-800)"
                rx="4.4"
                ry="2.6"
                transform="rotate(88 88 54)"
            />
            <ellipse
                cx="66"
                cy="90"
                fill="var(--color-primary-800)"
                rx="4.4"
                ry="2.6"
                transform="rotate(66 66 90)"
            />
            <ellipse
                cx="84"
                cy="98"
                fill="var(--color-primary-800)"
                rx="4.4"
                ry="2.6"
                transform="rotate(84 84 98)"
            />
            <ellipse
                cx="50"
                cy="92"
                fill="var(--color-primary-800)"
                rx="4.4"
                ry="2.6"
                transform="rotate(50 50 92)"
            />
            <ellipse
                cx="108"
                cy="94"
                fill="var(--color-primary-800)"
                rx="4.4"
                ry="2.6"
                transform="rotate(108 108 94)"
            />
        </Drawing>
    );
}
