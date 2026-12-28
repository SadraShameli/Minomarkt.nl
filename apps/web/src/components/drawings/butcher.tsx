import { Drawing, type DrawingProps } from './drawing';

export function Butcher({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 172 160"
            width="172"
        >
            <path
                d="M20 92C10 50 48 16 92 16c42 0 72 24 68 56-3 24-24 28-38 40-16 14-30 36-58 34-24-2-38-28-44-54z"
                fill="var(--color-primary-800)"
            />
            <path
                d="M16 82C6 42 44 6 88 6c42 0 72 24 68 56-3 24-24 28-38 40-16 14-30 36-58 34-24-2-38-28-44-54z"
                fill="var(--color-primary-300)"
            />
            <path
                d="M27 80C20 48 52 18 88 18c36 0 60 20 57 44-3 17-20 21-34 33-16 14-28 31-50 30-18-2-28-22-34-45z"
                fill="var(--color-primary-600)"
            />
            <ellipse
                cx="62"
                cy="58"
                fill="var(--color-white)"
                rx="17"
                ry="15"
            />
            <ellipse
                cx="62"
                cy="58"
                fill="var(--color-primary-300)"
                rx="8"
                ry="7"
            />
            <path
                d="M92 38q22-2 34 14M94 62q14 0 22 8M52 92q14 8 26 0M78 102q-6 8-14 9"
                fill="none"
                stroke="var(--color-primary-200)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="6"
            />
        </Drawing>
    );
}
