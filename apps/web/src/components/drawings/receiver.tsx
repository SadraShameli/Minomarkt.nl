import { Drawing, type DrawingProps } from './drawing';

export function Receiver({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <path
                d="M46.8 42.4C18.7 78.9 33.5 124.6 77.7 137.5"
                data-part="handle"
                fill="none"
                stroke="var(--color-primary-800)"
                strokeLinecap="round"
                strokeWidth="30"
            />
            <path
                d="M41.7 39.9C13.6 76.3 28.5 122.0 72.6 135.0"
                data-part="handle"
                fill="none"
                stroke="var(--color-primary-600)"
                strokeLinecap="round"
                strokeWidth="28"
            />
            <path
                d="M38.0 70.5C36.6 85.7 41.6 100.9 51.6 112.4"
                data-part="handle"
                fill="none"
                stroke="var(--color-primary-400)"
                strokeLinecap="round"
                strokeWidth="7"
            />
            <path
                d="M52.5 40.6L69.6 35.0"
                data-part="earpiece"
                fill="none"
                stroke="var(--color-primary-800)"
                strokeLinecap="round"
                strokeWidth="36"
            />
            <path
                d="M47.4 38.0L64.5 32.4"
                data-part="earpiece"
                fill="none"
                stroke="var(--color-primary-500)"
                strokeLinecap="round"
                strokeWidth="36"
            />
            <path
                d="M83.4 135.7L100.5 130.1"
                data-part="mouthpiece"
                fill="none"
                stroke="var(--color-primary-800)"
                strokeLinecap="round"
                strokeWidth="36"
            />
            <path
                d="M78.3 133.1L95.5 127.6"
                data-part="mouthpiece"
                fill="none"
                stroke="var(--color-primary-500)"
                strokeLinecap="round"
                strokeWidth="36"
            />
            <path
                d="M99.2 54.8Q114.2 68.9 110.3 89.1M112.0 36.0Q139.0 60.8 131.7 96.8"
                data-part="sound"
                fill="none"
                stroke="var(--color-primary-400)"
                strokeLinecap="round"
                strokeWidth="9"
            />
        </Drawing>
    );
}
