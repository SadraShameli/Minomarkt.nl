import { Drawing, type DrawingProps } from './drawing';

export function Grill({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 112 160"
            width="112"
        >
            <path
                d="M56 6v148"
                fill="none"
                stroke="var(--color-primary-950)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="7"
            />
            <rect
                fill="var(--color-primary-950)"
                height="13"
                rx="6.5"
                width="80"
                x="16"
                y="146"
            />
            <rect
                fill="var(--color-primary-400)"
                height="10"
                rx="5"
                width="52"
                x="30"
                y="132"
            />
            <path
                d="M26 26q30-14 60 0 14 40-8 104-22 10-44 0-22-64-8-104z"
                data-part="meat"
                fill="var(--color-primary-700)"
            />
            <path
                d="M86 26q14 40-8 104-8 4-18 5 18-50 10-115 9 2 16 6z"
                data-part="meat"
                fill="var(--color-primary-800)"
            />
            <path
                d="M27 42q14 7 30 2t26 3M23 60q16 8 34 2t29 3M24 78q16 8 32 2t28 3M27 96q14 7 28 2t26 2M31 113q12 6 24 2t21 1"
                data-part="cuts"
                fill="none"
                stroke="var(--color-primary-400)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="5.5"
            />
            <ellipse
                cx="56"
                cy="20"
                fill="var(--color-primary-500)"
                rx="15"
                ry="7"
            />
        </Drawing>
    );
}
