import { Drawing, type DrawingProps } from './drawing';

export function Coins({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <ellipse
                cx="80"
                cy="124"
                data-part="lower-coin"
                fill="var(--color-primary-700)"
                rx="62"
                ry="26"
            />
            <path
                d="M18 100h124v24H18z"
                data-part="lower-coin"
                fill="var(--color-primary-700)"
            />
            <ellipse
                cx="80"
                cy="100"
                data-part="lower-coin"
                fill="var(--color-primary-500)"
                rx="62"
                ry="26"
            />
            <ellipse
                cx="80"
                cy="84"
                data-part="upper-coin"
                fill="var(--color-primary-700)"
                rx="62"
                ry="26"
            />
            <path
                d="M18 58h124v26H18z"
                data-part="upper-coin"
                fill="var(--color-primary-700)"
            />
            <ellipse
                cx="80"
                cy="58"
                data-part="upper-coin"
                fill="var(--color-primary-300)"
                rx="62"
                ry="26"
            />
            <ellipse
                cx="80"
                cy="58"
                data-part="upper-coin"
                fill="var(--color-primary-200)"
                rx="46"
                ry="18"
            />
            <path
                d="M92 50c-14-6-28 0-28 8s14 14 28 8M58 55h22M58 61h20"
                data-part="upper-coin"
                fill="none"
                stroke="var(--color-primary-800)"
                strokeLinecap="round"
                strokeWidth="5"
            />
        </Drawing>
    );
}
