import { Drawing, type DrawingProps } from './drawing';

export function Clock({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <circle
                cx="80"
                cy="80"
                fill="var(--color-white)"
                r="73"
                stroke="var(--color-primary-700)"
                strokeWidth="12"
            />
            <path
                d="M80 20v12"
                stroke="var(--color-primary-800)"
                strokeLinecap="round"
                strokeWidth="5"
                transform="rotate(0 80 80)"
            />
            <path
                d="M80 20v6"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeWidth="5"
                transform="rotate(30 80 80)"
            />
            <path
                d="M80 20v6"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeWidth="5"
                transform="rotate(60 80 80)"
            />
            <path
                d="M80 20v12"
                stroke="var(--color-primary-800)"
                strokeLinecap="round"
                strokeWidth="5"
                transform="rotate(90 80 80)"
            />
            <path
                d="M80 20v6"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeWidth="5"
                transform="rotate(120 80 80)"
            />
            <path
                d="M80 20v6"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeWidth="5"
                transform="rotate(150 80 80)"
            />
            <path
                d="M80 20v12"
                stroke="var(--color-primary-800)"
                strokeLinecap="round"
                strokeWidth="5"
                transform="rotate(180 80 80)"
            />
            <path
                d="M80 20v6"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeWidth="5"
                transform="rotate(210 80 80)"
            />
            <path
                d="M80 20v6"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeWidth="5"
                transform="rotate(240 80 80)"
            />
            <path
                d="M80 20v12"
                stroke="var(--color-primary-800)"
                strokeLinecap="round"
                strokeWidth="5"
                transform="rotate(270 80 80)"
            />
            <path
                d="M80 20v6"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeWidth="5"
                transform="rotate(300 80 80)"
            />
            <path
                d="M80 20v6"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeWidth="5"
                transform="rotate(330 80 80)"
            />
            <g transform="rotate(180 80 80)">
                <path
                    d="M80 80V48"
                    data-part="hour"
                    stroke="var(--color-primary-950)"
                    strokeLinecap="round"
                    strokeWidth="10"
                />
            </g>
            <path
                d="M80 80V34"
                data-part="minute"
                stroke="var(--color-primary-950)"
                strokeLinecap="round"
                strokeWidth="6"
            />
            <circle cx="80" cy="80" fill="var(--color-primary-700)" r="7" />
        </Drawing>
    );
}
