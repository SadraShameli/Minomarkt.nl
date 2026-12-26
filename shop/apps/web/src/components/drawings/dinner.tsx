import { Drawing, type DrawingProps } from './drawing';

export function Dinner({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 196 160"
            width="196"
        >
            <path
                d="M20 12v38M34 12v38M27 50v104"
                data-part="fork"
                fill="none"
                stroke="var(--color-primary-950)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="8"
            />
            <path
                d="M20 46q0 12 7 12t7-12"
                data-part="fork"
                fill="none"
                stroke="var(--color-primary-950)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="8"
            />
            <path
                d="M166 10c20 6 24 52 14 84h-14z"
                data-part="knife"
                fill="var(--color-primary-950)"
            />
            <path
                d="M169 90v64"
                data-part="knife"
                fill="none"
                stroke="var(--color-primary-950)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="8"
            />
            <ellipse
                cx="98"
                cy="86"
                fill="var(--color-primary-300)"
                rx="60"
                ry="60"
            />
            <ellipse
                cx="98"
                cy="82"
                fill="var(--color-white)"
                rx="60"
                ry="60"
            />
            <ellipse
                cx="98"
                cy="82"
                fill="var(--color-primary-200)"
                rx="43"
                ry="43"
            />
            <path
                d="M66 82a32 32 0 0 1 58-18l-26 18z"
                data-part="food"
                fill="var(--color-primary-700)"
            />
            <path
                d="M126 68a32 32 0 0 1-22 45l-6-31z"
                data-part="food"
                fill="var(--color-primary-500)"
            />
            <path
                d="M98 114a32 32 0 0 1-32-30l32-2z"
                data-part="food"
                fill="var(--color-primary-400)"
            />
            <ellipse
                cx="84"
                cy="70"
                data-part="topping"
                fill="var(--color-primary-200)"
                rx="5"
                ry="5"
            />
            <ellipse
                cx="98"
                cy="63"
                data-part="topping"
                fill="var(--color-primary-200)"
                rx="5"
                ry="5"
            />
            <ellipse
                cx="113"
                cy="92"
                data-part="topping"
                fill="var(--color-primary-200)"
                rx="5"
                ry="5"
            />
            <path
                d="M76 94l10 8M86 91l6 6"
                data-part="topping"
                fill="none"
                stroke="var(--color-primary-100)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="4.5"
            />
        </Drawing>
    );
}
