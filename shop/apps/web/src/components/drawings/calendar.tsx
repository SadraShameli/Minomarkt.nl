import { Drawing, type DrawingProps } from './drawing';

export function Calendar({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <rect
                fill="var(--color-white)"
                height="126"
                rx="20"
                width="136"
                x="12"
                y="24"
            />
            <path
                d="M12 62V44a20 20 0 0 1 20-20h96a20 20 0 0 1 20 20v18z"
                fill="var(--color-primary-600)"
            />
            <path
                d="M48 12v24M112 12v24"
                data-part="rings"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeWidth="10"
            />
            <g data-part="days" fill="var(--color-primary-200)">
                <circle cx="44" cy="86" r="9" />
                <circle cx="80" cy="86" r="9" />
                <circle cx="116" cy="86" r="9" />
                <circle cx="44" cy="120" r="9" />
                <circle cx="116" cy="120" r="9" />
            </g>
            <circle
                cx="80"
                cy="120"
                data-part="today"
                fill="var(--color-primary-700)"
                r="17"
            />
            <path
                d="M72 120l6 6 10-11"
                data-part="check"
                fill="none"
                stroke="var(--color-white)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="5"
            />
        </Drawing>
    );
}
