import { Drawing, type DrawingProps } from './drawing';

export function Gathering({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 184 160"
            width="184"
        >
            <ellipse
                cx="92"
                cy="140"
                fill="var(--color-primary-800)"
                rx="88"
                ry="15"
            />
            <ellipse
                cx="92"
                cy="134"
                fill="var(--color-primary-950)"
                rx="88"
                ry="14"
            />
            <ellipse
                cx="92"
                cy="130"
                fill="var(--color-primary-700)"
                rx="74"
                ry="10"
            />
            <path
                d="M22 126C22 78 52 44 92 44s70 34 70 82c0 12-140 12-140 0z"
                data-part="cover"
                fill="var(--color-white)"
            />
            <path
                d="M162 126c0-48-30-82-70-82 26 12 42 42 42 91 16-2 28-5 28-9z"
                data-part="cover"
                fill="var(--color-primary-200)"
            />
            <path
                d="M42 108c2-20 12-34 26-42"
                data-part="cover"
                fill="none"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="7"
            />
            <ellipse
                cx="92"
                cy="34"
                data-part="cover"
                fill="var(--color-primary-600)"
                rx="12"
                ry="12"
            />
            <rect
                data-part="cover"
                fill="var(--color-primary-950)"
                height="9"
                rx="4.5"
                width="28"
                x="78"
                y="40"
            />
        </Drawing>
    );
}
