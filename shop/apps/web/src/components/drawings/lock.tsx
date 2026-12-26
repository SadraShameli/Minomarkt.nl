import { Drawing, type DrawingProps } from './drawing';

export function Lock({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="176"
            viewBox="0 0 150 176"
            width="150"
        >
            <path
                d="M38 84V52a37 37 0 0 1 74 0v32"
                data-part="shackle"
                fill="none"
                stroke="var(--color-primary-950)"
                strokeLinecap="round"
                strokeWidth="17"
            />
            <rect
                fill="var(--color-primary-500)"
                height="98"
                rx="24"
                width="130"
                x="10"
                y="74"
            />
            <path
                d="M116 74a24 24 0 0 1 24 24v50a24 24 0 0 1-24 24H96c17-6 26-20 26-40V98c0-10-2-18-6-24z"
                fill="var(--color-primary-600)"
            />
            <rect
                fill="var(--color-primary-300)"
                height="9"
                rx="4.500"
                width="42"
                x="24"
                y="88"
            />
            <circle
                cx="74"
                cy="117"
                data-part="keyhole"
                fill="var(--color-primary-950)"
                r="14"
            />
            <path
                d="M74 118v26"
                data-part="keyhole"
                stroke="var(--color-primary-950)"
                strokeLinecap="round"
                strokeWidth="12"
            />
        </Drawing>
    );
}
