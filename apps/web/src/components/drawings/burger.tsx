import { Drawing, type DrawingProps } from './drawing';

export function Burger({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 176 160"
            width="176"
        >
            <path
                d="M18 118h140v14c0 16-12 24-26 24H44c-14 0-26-8-26-24z"
                data-part="bottom-bun"
                fill="var(--color-primary-500)"
            />
            <path
                d="M158 118v14c0 16-12 24-26 24h-20c16-6 22-18 24-38z"
                data-part="bottom-bun"
                fill="var(--color-primary-600)"
            />
            <rect
                data-part="meat"
                fill="var(--color-primary-950)"
                height="28"
                rx="14"
                width="156"
                x="10"
                y="96"
            />
            <path
                d="M12 88h152l-22 6-20 22-22-20-88 2z"
                data-part="cheese"
                fill="var(--color-primary-300)"
            />
            <path
                d="M8 72h160v18H8z"
                data-part="lettuce"
                fill="var(--color-primary-200)"
            />
            <path
                d="M16 74C16 34 46 8 88 8s72 26 72 66c0 6-144 6-144 0z"
                data-part="top-bun"
                fill="var(--color-primary-500)"
            />
            <path
                d="M160 74c0-40-30-66-72-66 30 10 48 32 48 70 14-1 24-2 24-4z"
                data-part="top-bun"
                fill="var(--color-primary-600)"
            />
            <ellipse
                cx="58"
                cy="34"
                data-part="top-bun"
                fill="var(--color-primary-100)"
                rx="6"
                ry="3.6"
                transform="rotate(-30 58 34)"
            />
            <ellipse
                cx="84"
                cy="24"
                data-part="top-bun"
                fill="var(--color-primary-100)"
                rx="6"
                ry="3.6"
                transform="rotate(5 84 24)"
            />
            <ellipse
                cx="110"
                cy="34"
                data-part="top-bun"
                fill="var(--color-primary-100)"
                rx="6"
                ry="3.6"
                transform="rotate(28 110 34)"
            />
            <ellipse
                cx="44"
                cy="54"
                data-part="top-bun"
                fill="var(--color-primary-100)"
                rx="6"
                ry="3.6"
                transform="rotate(-40 44 54)"
            />
            <ellipse
                cx="74"
                cy="48"
                data-part="top-bun"
                fill="var(--color-primary-100)"
                rx="6"
                ry="3.6"
                transform="rotate(-8 74 48)"
            />
            <ellipse
                cx="102"
                cy="54"
                data-part="top-bun"
                fill="var(--color-primary-100)"
                rx="6"
                ry="3.6"
                transform="rotate(18 102 54)"
            />
            <ellipse
                cx="128"
                cy="56"
                data-part="top-bun"
                fill="var(--color-primary-100)"
                rx="6"
                ry="3.6"
                transform="rotate(40 128 56)"
            />
        </Drawing>
    );
}
