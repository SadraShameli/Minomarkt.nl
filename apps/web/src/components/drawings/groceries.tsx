import { Drawing, type DrawingProps } from './drawing';

export function Groceries({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 168 160"
            width="168"
        >
            <rect
                data-part="bottle"
                fill="var(--color-primary-800)"
                height="76"
                rx="8"
                width="26"
                x="34"
                y="22"
            />
            <rect
                data-part="bottle"
                fill="var(--color-primary-950)"
                height="24"
                rx="5"
                width="14"
                x="40"
                y="6"
            />
            <rect
                data-part="bottle"
                fill="var(--color-primary-200)"
                height="24"
                rx="0"
                width="26"
                x="34"
                y="48"
            />
            <g data-part="bread" transform="rotate(14 110 50)">
                <rect
                    fill="var(--color-primary-400)"
                    height="84"
                    rx="13"
                    width="26"
                    x="98"
                    y="6"
                />
                <path
                    d="M105 24l12 6M105 40l12 6M105 56l12 6"
                    fill="none"
                    stroke="var(--color-primary-200)"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="5"
                />
            </g>
            <rect
                data-part="box"
                fill="var(--color-white)"
                height="50"
                rx="5"
                width="34"
                x="66"
                y="40"
            />
            <rect
                data-part="box"
                fill="var(--color-primary-700)"
                height="16"
                rx="5"
                width="34"
                x="66"
                y="40"
            />
            <path
                d="M75 68h16"
                data-part="box"
                fill="none"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="5"
            />
            <path
                d="M12 78h144l-13 72a10 10 0 0 1-10 8H35a10 10 0 0 1-10-8z"
                fill="var(--color-primary-600)"
            />
            <path
                d="M156 78l-13 72a10 10 0 0 1-10 8h-24l14-80z"
                fill="var(--color-primary-700)"
            />
            <path
                d="M46 98l5 42M70 98l2 42M96 98l-2 42M121 98l-5 42"
                fill="none"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="7"
            />
            <rect
                fill="var(--color-primary-950)"
                height="18"
                rx="9"
                width="160"
                x="4"
                y="68"
            />
        </Drawing>
    );
}
