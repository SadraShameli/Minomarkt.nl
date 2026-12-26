import { Drawing, type DrawingProps } from './drawing';

export function Wrap({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 112 160"
            width="112"
        >
            <g transform="rotate(9 56 80)">
                <path
                    d="M20 44C20 22 38 10 56 10s36 12 36 34l-10 92c-1 10-10 18-26 18s-25-8-26-18z"
                    fill="var(--color-primary-200)"
                />
                <ellipse
                    cx="56"
                    cy="42"
                    fill="var(--color-primary-300)"
                    rx="35"
                    ry="25"
                />
                <ellipse
                    cx="56"
                    cy="41"
                    fill="var(--color-primary-100)"
                    rx="29"
                    ry="19"
                />
                <ellipse
                    cx="42"
                    cy="36"
                    fill="var(--color-primary-700)"
                    rx="11"
                    ry="8"
                />
                <ellipse
                    cx="60"
                    cy="31"
                    fill="var(--color-primary-800)"
                    rx="12"
                    ry="8"
                />
                <ellipse
                    cx="74"
                    cy="40"
                    fill="var(--color-primary-700)"
                    rx="10"
                    ry="8"
                />
                <ellipse
                    cx="50"
                    cy="47"
                    fill="var(--color-primary-600)"
                    rx="12"
                    ry="8"
                />
                <ellipse
                    cx="66"
                    cy="50"
                    fill="var(--color-primary-800)"
                    rx="11"
                    ry="7"
                />
                <path
                    d="M40 45q8 5 16-1t18 2"
                    fill="none"
                    stroke="var(--color-white)"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="4.5"
                />
                <path
                    d="M22 76 90 62 82 136c-1 10-10 18-26 18s-25-8-26-18z"
                    fill="var(--color-primary-500)"
                />
                <path
                    d="M90 62 82 136c-1 10-10 18-26 18 12-6 16-14 17-24l5-65z"
                    fill="var(--color-primary-600)"
                />
                <path
                    d="M31 98 84 87M34 118 82 108"
                    fill="none"
                    stroke="var(--color-primary-300)"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="5"
                />
            </g>
        </Drawing>
    );
}
