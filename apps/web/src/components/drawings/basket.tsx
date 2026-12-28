import { Drawing, type DrawingProps } from './drawing';

export function Basket({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="132"
            viewBox="22 0 156 132"
            width="156"
        >
            <path
                d="M52 56Q60 8 101 7q42 0 49 48"
                fill="none"
                stroke="var(--color-primary-600)"
                strokeLinecap="round"
                strokeWidth="11"
                transform="translate(0 4)"
            />
            <path
                d="M52 56Q60 8 101 7q42 0 49 48"
                fill="none"
                stroke="var(--color-primary-800)"
                strokeLinecap="round"
                strokeWidth="11"
            />
            <path
                d="M33 60q67-6 135 0l-12 55q-2 9-12 10-43 4-87 0-10-1-12-10z"
                fill="var(--color-primary-600)"
                transform="translate(0 5)"
            />
            <path
                d="M33 60q67-6 135 0l-12 55q-2 9-12 10-43 4-87 0-10-1-12-10z"
                fill="var(--color-primary-400)"
            />
            <path
                d="M44 80q57 6 113-1M48 99q53 6 105-1M74 66l5 56M101 65v59M129 66l-6 56"
                fill="none"
                stroke="var(--color-primary-500)"
                strokeLinecap="round"
                strokeWidth="5"
            />
            <path
                d="M29 52q72-8 143 1 6 1 5 8-1 7-7 7-69-7-139 0-7 0-8-7-1-8 6-9z"
                fill="var(--color-primary-300)"
            />
            <path
                d="M38 59q30-3 58-3"
                fill="none"
                stroke="var(--color-primary-200)"
                strokeLinecap="round"
                strokeWidth="4"
            />
        </Drawing>
    );
}
