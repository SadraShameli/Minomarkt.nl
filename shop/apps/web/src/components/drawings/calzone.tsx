import { Drawing, type DrawingProps } from './drawing';

export function Calzone({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <path
                d="M8 116C8 62 40 28 82 28s70 34 70 88c0 12-144 12-144 0z"
                fill="var(--color-primary-600)"
            />
            <path
                d="M8 112C8 60 40 26 82 26s70 34 70 86c0 12-144 12-144 0z"
                fill="var(--color-primary-500)"
            />
            <path
                d="M13 104C17 60 44 33 81 33s63 27 66 71"
                fill="none"
                stroke="var(--color-primary-400)"
                strokeDasharray=".1 20.500"
                strokeLinecap="round"
                strokeWidth="15"
            />
            <path
                d="M52 82l16-12M78 92l18-14M104 84l12-10"
                stroke="var(--color-primary-800)"
                strokeLinecap="round"
                strokeWidth="6"
            />
            <circle cx="62" cy="100" fill="var(--color-primary-100)" r="4" />
            <circle cx="92" cy="64" fill="var(--color-primary-100)" r="4" />
            <circle cx="118" cy="102" fill="var(--color-primary-100)" r="4" />
        </Drawing>
    );
}
