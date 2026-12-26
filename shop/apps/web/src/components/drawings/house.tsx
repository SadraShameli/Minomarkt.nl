import { Drawing, type DrawingProps } from './drawing';

export function House({ className }: DrawingProps) {
    return (
        <Drawing className={className} viewBox="0 0 168 160">
            <path
                d="M30 72h108v80a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6z"
                fill="var(--color-primary-200)"
            />
            <path
                d="M112 72h26v80a6 6 0 0 1-6 6h-20z"
                fill="var(--color-primary-300)"
            />
            <rect
                data-part="roof"
                fill="var(--color-primary-800)"
                height="40"
                rx="4"
                width="18"
                x="112"
                y="14"
            />
            <path
                d="M6 78 84 10l78 68-10 10-68-58-68 58z"
                data-part="roof"
                fill="var(--color-primary-700)"
            />
            <rect
                data-part="door"
                fill="var(--color-primary-800)"
                height="58"
                rx="5"
                width="32"
                x="48"
                y="100"
            />
            <ellipse
                cx="72"
                cy="130"
                data-part="door"
                fill="var(--color-primary-200)"
                rx="3.5"
                ry="3.5"
            />
            <rect
                data-part="window"
                fill="var(--color-white)"
                height="30"
                rx="5"
                width="30"
                x="94"
                y="98"
            />
            <path
                d="M109 98v30M94 113h30"
                data-part="window"
                fill="none"
                stroke="var(--color-primary-500)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="4.5"
            />
        </Drawing>
    );
}
