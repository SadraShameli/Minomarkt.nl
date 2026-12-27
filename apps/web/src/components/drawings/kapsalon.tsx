import { Drawing, type DrawingProps } from './drawing';

export function Kapsalon({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <path
                d="M10 62h140l-16 66c-2 8-8 12-16 12H42c-8 0-14-4-16-12z"
                fill="var(--color-primary-300)"
            />
            <path
                d="M34 84l8 44M58 84l4 44M80 84v44M102 84l-4 44M126 84l-8 44"
                fill="none"
                stroke="var(--color-primary-400)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="4"
            />
            <path
                d="M18 62c2-14 12-22 24-22 4-12 18-18 30-12 8-10 28-10 36 2 14-4 26 4 28 16 4 4 6 10 6 16z"
                fill="var(--color-primary-500)"
            />
            <path
                d="M30 60c4-10 14-14 22-8 6-12 22-14 30-4 8-8 22-6 26 4 8-4 18 0 20 8z"
                fill="var(--color-primary-200)"
            />
            <rect
                fill="var(--color-primary-700)"
                height="8"
                rx="4"
                transform="rotate(-30 44.0 46.0)"
                width="18"
                x="35"
                y="42"
            />
            <rect
                fill="var(--color-primary-700)"
                height="8"
                rx="4"
                transform="rotate(15 70.0 38.0)"
                width="18"
                x="61"
                y="34"
            />
            <rect
                fill="var(--color-primary-700)"
                height="8"
                rx="4"
                transform="rotate(-20 98.0 38.0)"
                width="18"
                x="89"
                y="34"
            />
            <rect
                fill="var(--color-primary-700)"
                height="8"
                rx="4"
                transform="rotate(30 118.0 50.0)"
                width="18"
                x="109"
                y="46"
            />
            <rect
                fill="var(--color-primary-700)"
                height="8"
                rx="4"
                transform="rotate(5 84.0 52.0)"
                width="18"
                x="75"
                y="48"
            />
            <path
                d="M40 56q12-8 22 0t22 0 22 0"
                fill="none"
                stroke="var(--color-white)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="5"
            />
            <rect
                fill="var(--color-primary-200)"
                height="13"
                rx="6.5"
                width="152"
                x="4"
                y="58"
            />
        </Drawing>
    );
}
