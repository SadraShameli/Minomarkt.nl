import { Drawing, type DrawingProps } from './drawing';

export function Fries({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <rect
                fill="var(--color-primary-300)"
                height="74"
                rx="3"
                transform="rotate(-14 44.5 67.0)"
                width="13"
                x="38"
                y="30"
            />
            <rect
                fill="var(--color-primary-200)"
                height="84"
                rx="3"
                transform="rotate(-8 60.5 58.0)"
                width="13"
                x="54"
                y="16"
            />
            <rect
                fill="var(--color-primary-300)"
                height="88"
                rx="3"
                transform="rotate(-2 76.5 54.0)"
                width="13"
                x="70"
                y="10"
            />
            <rect
                fill="var(--color-primary-200)"
                height="86"
                rx="3"
                transform="rotate(4 92.5 57.0)"
                width="13"
                x="86"
                y="14"
            />
            <rect
                fill="var(--color-primary-300)"
                height="80"
                rx="3"
                transform="rotate(10 108.5 62.0)"
                width="13"
                x="102"
                y="22"
            />
            <rect
                fill="var(--color-primary-200)"
                height="60"
                rx="3"
                transform="rotate(-4 52.5 70.0)"
                width="13"
                x="46"
                y="40"
            />
            <rect
                fill="var(--color-primary-200)"
                height="70"
                rx="3"
                transform="rotate(2 84.5 65.0)"
                width="13"
                x="78"
                y="30"
            />
            <rect
                fill="var(--color-primary-300)"
                height="60"
                rx="3"
                transform="rotate(-5 100.5 68.0)"
                width="13"
                x="94"
                y="38"
            />
            <rect
                fill="var(--color-primary-300)"
                height="66"
                rx="3"
                transform="rotate(5 68.5 67.0)"
                width="13"
                x="62"
                y="34"
            />
            <path
                d="M26 74c18 12 90 12 108 0l-12 70c-1 6-6 10-12 10H50c-6 0-11-4-12-10z"
                fill="var(--color-primary-600)"
            />
            <path
                d="M134 74l-12 70c-1 6-6 10-12 10H94c12-14 18-40 18-73 9-2 17-4 22-7z"
                fill="var(--color-primary-700)"
            />
            <path
                d="M48 100l5 38M70 104l2 38M91 104l-2 38"
                fill="none"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="6"
            />
        </Drawing>
    );
}
