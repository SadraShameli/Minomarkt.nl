import { Drawing, type DrawingProps } from './drawing';

export function Parcel({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <path
                d="M8 48 80 14l72 34-72 34z"
                fill="var(--color-primary-300)"
            />
            <path
                d="M8 48l72 34v74L14 125a10 10 0 0 1-6-9z"
                fill="var(--color-primary-500)"
            />
            <path
                d="M152 48 80 82v74l66-31a10 10 0 0 0 6-9z"
                fill="var(--color-primary-600)"
            />
            <path
                d="M40 33l72 34v22l14-7V60L55 26z"
                fill="var(--color-primary-100)"
            />
            <path d="M112 67v22l14-7V60z" fill="var(--color-primary-200)" />
            <path d="M20 92l32 15v24l-32-15z" fill="var(--color-white)" />
            <path
                d="M27 103l18 8.5M27 112l11 5"
                fill="none"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="4"
            />
        </Drawing>
    );
}
