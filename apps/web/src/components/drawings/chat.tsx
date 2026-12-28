import { Drawing, type DrawingProps } from './drawing';

export function Chat({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 176 160"
            width="176"
        >
            <path
                d="M22 10h88a18 18 0 0 1 18 18v44a18 18 0 0 1-18 18H58l-26 24V90H22A18 18 0 0 1 4 72V28a18 18 0 0 1 18-18z"
                data-part="first-bubble"
                fill="var(--color-primary-500)"
            />
            <path
                d="M28 38h74M28 62h48"
                data-part="lines"
                fill="none"
                stroke="var(--color-white)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="9"
            />
            <path
                d="M84 62h70a18 18 0 0 1 18 18v38a18 18 0 0 1-18 18h-6v22l-24-22H84a18 18 0 0 1-18-18V80a18 18 0 0 1 18-18z"
                data-part="second-bubble"
                fill="var(--color-primary-200)"
            />
            <ellipse
                cx="97"
                cy="99"
                data-part="dot"
                fill="var(--color-primary-800)"
                rx="7"
                ry="7"
            />
            <ellipse
                cx="119"
                cy="99"
                data-part="dot"
                fill="var(--color-primary-800)"
                rx="7"
                ry="7"
            />
            <ellipse
                cx="141"
                cy="99"
                data-part="dot"
                fill="var(--color-primary-800)"
                rx="7"
                ry="7"
            />
        </Drawing>
    );
}
