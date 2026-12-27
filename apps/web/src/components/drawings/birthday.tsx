import { Drawing, type DrawingProps } from './drawing';

export function Birthday({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 168 160"
            width="168"
        >
            <ellipse
                cx="84"
                cy="146"
                fill="var(--color-primary-950)"
                rx="80"
                ry="13"
            />
            <ellipse
                cx="84"
                cy="141"
                fill="var(--color-white)"
                rx="80"
                ry="12"
            />
            <path
                d="M20 92h128v44c0 14-128 14-128 0z"
                fill="var(--color-primary-700)"
            />
            <path
                d="M20 92v10c6 14 18 14 22 2 4 16 20 16 24 2 4 14 32 14 36 0 4 14 20 14 24-2 4 12 16 12 22-2V92z"
                fill="var(--color-primary-200)"
            />
            <ellipse
                cx="84"
                cy="92"
                fill="var(--color-primary-100)"
                rx="64"
                ry="13"
            />
            <path
                d="M44 52h80v38c0 11-80 11-80 0z"
                data-part="top-tier"
                fill="var(--color-primary-600)"
            />
            <path
                d="M44 52v8c4 12 14 12 17 2 3 13 16 13 20 2 4 12 18 12 22 0 4 10 17 10 21-2V52z"
                data-part="top-tier"
                fill="var(--color-white)"
            />
            <ellipse
                cx="84"
                cy="52"
                data-part="top-tier"
                fill="var(--color-primary-200)"
                rx="40"
                ry="9"
            />
            <ellipse
                cx="62"
                cy="46"
                data-part="fruit"
                fill="var(--color-primary-800)"
                rx="9"
                ry="9"
            />
            <ellipse
                cx="84"
                cy="42"
                data-part="fruit"
                fill="var(--color-primary-700)"
                rx="10"
                ry="10"
            />
            <ellipse
                cx="106"
                cy="46"
                data-part="fruit"
                fill="var(--color-primary-800)"
                rx="9"
                ry="9"
            />
            <path
                d="M84 34q2-14 14-18"
                data-part="fruit"
                fill="none"
                stroke="var(--color-primary-950)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="4.5"
            />
        </Drawing>
    );
}
