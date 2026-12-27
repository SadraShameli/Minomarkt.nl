import { Drawing, type DrawingProps } from './drawing';

export function MenuScreen({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="190"
            viewBox="0 0 250 190"
            width="250"
        >
            <path d="M88 150h40l6 26H82z" fill="var(--color-primary-800)" />
            <rect
                fill="var(--color-primary-950)"
                height="13"
                rx="6.500"
                width="100"
                x="58"
                y="170"
            />
            <rect
                fill="var(--color-primary-950)"
                height="134"
                rx="18"
                stroke="var(--color-primary-800)"
                strokeWidth="4"
                width="204"
                x="6"
                y="20"
            />
            <path
                d="M192 20a18 18 0 0 1 18 18v98a18 18 0 0 1-18 18h-16c10-6 14-14 14-26V44c0-12-2-19-8-24z"
                fill="var(--color-primary-900)"
            />
            <rect
                fill="var(--color-primary-100)"
                height="110"
                rx="9"
                width="172"
                x="18"
                y="32"
            />
            <g data-part="lines">
                <rect
                    fill="var(--color-primary-700)"
                    height="13"
                    rx="6.500"
                    width="66"
                    x="30"
                    y="45"
                />
                <rect
                    fill="var(--color-primary-300)"
                    height="7"
                    rx="3.500"
                    width="58"
                    x="30"
                    y="68"
                />
                <rect
                    fill="var(--color-primary-600)"
                    height="7"
                    rx="3.500"
                    width="16"
                    x="94"
                    y="68"
                />
                <rect
                    fill="var(--color-primary-300)"
                    height="7"
                    rx="3.500"
                    width="50"
                    x="30"
                    y="84"
                />
                <rect
                    fill="var(--color-primary-600)"
                    height="7"
                    rx="3.500"
                    width="16"
                    x="94"
                    y="84"
                />
                <rect
                    fill="var(--color-primary-300)"
                    height="7"
                    rx="3.500"
                    width="55"
                    x="30"
                    y="100"
                />
                <rect
                    fill="var(--color-primary-600)"
                    height="7"
                    rx="3.500"
                    width="16"
                    x="94"
                    y="100"
                />
                <rect
                    fill="var(--color-primary-300)"
                    height="7"
                    rx="3.500"
                    width="42"
                    x="30"
                    y="116"
                />
                <rect
                    fill="var(--color-primary-600)"
                    height="7"
                    rx="3.500"
                    width="16"
                    x="94"
                    y="116"
                />
            </g>
            <g data-part="pizza">
                <path
                    d="M151 58c17-2 29 10 30 26s-9 30-27 31-32-11-32-28 13-28 29-29z"
                    fill="var(--color-primary-500)"
                />
                <path
                    d="M151 64c13-1 23 8 24 20s-7 23-21 24-25-9-25-22 10-21 22-22z"
                    fill="var(--color-primary-300)"
                />
                <g fill="var(--color-primary-700)">
                    <circle cx="143" cy="77" r="5.500" />
                    <circle cx="161" cy="75" r="5" />
                    <circle cx="166" cy="92" r="5.500" />
                    <circle cx="148" cy="97" r="6" />
                </g>
            </g>
            <g data-part="card">
                <path
                    d="M176 92l58-9a8 8 0 0 1 9 7l9 74a8 8 0 0 1-7 9l-58 8a8 8 0 0 1-9-7l-9-73a8 8 0 0 1 7-9z"
                    fill="var(--color-white)"
                />
                <path
                    d="M234 83a8 8 0 0 1 9 7l9 74a8 8 0 0 1-7 9l-14 2-12-90z"
                    fill="var(--color-primary-100)"
                />
                <path
                    d="M183 107l30-4"
                    stroke="var(--color-primary-700)"
                    strokeLinecap="round"
                    strokeWidth="8"
                />
                <path
                    d="M185 122l40-5M187 135l40-5M188 148l28-4"
                    stroke="var(--color-primary-300)"
                    strokeLinecap="round"
                    strokeWidth="6"
                />
                <path
                    d="M190 163l15-2"
                    stroke="var(--color-primary-500)"
                    strokeLinecap="round"
                    strokeWidth="7"
                />
            </g>
        </Drawing>
    );
}
