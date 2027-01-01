import { Drawing, type DrawingProps } from './drawing';

export function AccountPhone({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 96 160"
            width="96"
        >
            <rect
                fill="var(--color-primary-950)"
                height="156"
                rx="18"
                width="88"
                x="4"
                y="2"
            />
            <rect
                fill="var(--color-white)"
                height="136"
                rx="10"
                width="72"
                x="12"
                y="12"
            />
            <rect
                fill="var(--color-primary-200)"
                height="20"
                rx="6"
                width="52"
                x="22"
                y="26"
            />
            <rect
                fill="var(--color-primary-500)"
                height="20"
                rx="6"
                width="52"
                x="22"
                y="54"
            />
            <rect
                fill="var(--color-primary-200)"
                height="20"
                rx="6"
                width="52"
                x="22"
                y="82"
            />
            <path
                d="M30 36h22M30 92h22"
                fill="none"
                stroke="var(--color-primary-700)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="5"
            />
            <path
                d="M30 64h22"
                fill="none"
                stroke="var(--color-white)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="5"
            />
            <path
                d="M59 64l4 4 7-8"
                fill="none"
                stroke="var(--color-white)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="4.5"
            />
            <rect
                fill="var(--color-primary-700)"
                height="20"
                rx="10"
                width="52"
                x="22"
                y="116"
            />
            <path
                d="M39 126h18"
                fill="none"
                stroke="var(--color-white)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="5"
            />
        </Drawing>
    );
}
