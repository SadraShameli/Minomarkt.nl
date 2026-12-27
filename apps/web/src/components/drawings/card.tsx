import { Drawing, type DrawingProps } from './drawing';

export function Card({ className }: DrawingProps) {
    return (
        <Drawing className={className} viewBox="0 0 188 160">
            <rect
                fill="var(--color-primary-800)"
                height="120"
                rx="18"
                width="176"
                x="8"
                y="26"
            />
            <rect
                fill="var(--color-primary-500)"
                height="120"
                rx="18"
                width="176"
                x="4"
                y="18"
            />
            <rect
                fill="var(--color-primary-700)"
                height="20"
                rx="0"
                width="176"
                x="4"
                y="36"
            />
            <rect
                fill="var(--color-white)"
                height="56"
                rx="8"
                width="52"
                x="18"
                y="68"
            />
            <ellipse
                cx="44"
                cy="86"
                data-part="head"
                fill="var(--color-primary-600)"
                rx="10"
                ry="10"
            />
            <path
                d="M26 118c2-14 10-18 18-18s16 4 18 18z"
                data-part="shoulders"
                fill="var(--color-primary-600)"
            />
            <path
                d="M86 78h74M86 96h74M86 114h44"
                data-part="lines"
                fill="none"
                stroke="var(--color-primary-100)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="7"
            />
        </Drawing>
    );
}
