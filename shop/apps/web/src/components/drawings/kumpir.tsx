import { Drawing, type DrawingProps } from './drawing';

export function Kumpir({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <path
                d="M14 92c-6-34 24-62 62-60 40 0 74 22 72 56-2 36-34 56-72 56-34 0-58-20-62-52z"
                fill="var(--color-primary-600)"
            />
            <path
                d="M30 82c4-24 30-38 56-34 26 2 48 16 46 34-4 14-18 10-28 20s-22 14-34 4-38-4-40-24z"
                fill="var(--color-primary-50)"
            />
            <path
                d="M62 66l34-6 10 24-30 10z"
                fill="var(--color-primary-100)"
            />
            <ellipse
                cx="34"
                cy="116"
                fill="var(--color-primary-800)"
                rx="6"
                ry="4"
                transform="rotate(30 34 116)"
            />
            <ellipse
                cx="120"
                cy="122"
                fill="var(--color-primary-800)"
                rx="6"
                ry="4"
                transform="rotate(-30 120 122)"
            />
            <ellipse
                cx="82"
                cy="132"
                fill="var(--color-primary-800)"
                rx="5"
                ry="3"
            />
        </Drawing>
    );
}
