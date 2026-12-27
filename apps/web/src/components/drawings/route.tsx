import { Drawing, type DrawingProps } from './drawing';

export function Route({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 176 160"
            width="176"
        >
            <path
                d="M8 92l52-16 56 16 52-16v66l-52 16-56-16-52 16z"
                data-part="map"
                fill="var(--color-primary-200)"
            />
            <path
                d="M60 76l56 16v66l-56-16z"
                data-part="map"
                fill="var(--color-primary-300)"
            />
            <path
                d="M8 128l52-14 56 18 52-20"
                data-part="road"
                fill="none"
                stroke="var(--color-white)"
                strokeWidth="8"
            />
            <ellipse
                cx="88"
                cy="126"
                data-part="shadow"
                fill="var(--color-primary-800)"
                rx="16"
                ry="5"
            />
            <path
                d="M88 124C62 92 48 74 48 50a40 40 0 0 1 80 0c0 24-14 42-40 74z"
                data-part="pin"
                fill="var(--color-primary-700)"
            />
            <path
                d="M88 124c26-32 40-50 40-74a40 40 0 0 0-34-39.500c12 8 18 21 18 37.500 0 24-10 48-24 76z"
                data-part="pin"
                fill="var(--color-primary-800)"
            />
            <circle
                cx="86"
                cy="49"
                data-part="pin"
                fill="var(--color-white)"
                r="16"
            />
        </Drawing>
    );
}
