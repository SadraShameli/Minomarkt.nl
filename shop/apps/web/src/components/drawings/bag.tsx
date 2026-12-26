import { Drawing, type DrawingProps } from './drawing';

export function Bag({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 142 160"
            width="142"
        >
            <path
                d="M58 46C58 4 102 4 102 46"
                fill="none"
                stroke="var(--color-primary-600)"
                strokeLinecap="round"
                strokeWidth="6"
            />
            <path d="M6 56 30 42h106L112 56z" fill="var(--color-primary-800)" />
            <path
                d="M112 56 136 42v100a6 6 0 0 1-3 5l-21 13z"
                fill="var(--color-primary-600)"
            />
            <path
                d="M6 56h106v104H12a6 6 0 0 1-6-6z"
                fill="var(--color-primary-500)"
            />
            <path d="M6 56h106v12H6z" fill="var(--color-primary-400)" />
            <path
                d="M36 62C36 14 82 14 82 62"
                fill="none"
                stroke="var(--color-primary-700)"
                strokeLinecap="round"
                strokeWidth="6"
            />
            <g data-part="receipt">
                <path d="M36 84h46v54H36z" fill="var(--color-white)" />
                <path
                    d="M44 97h30M44 108h30M44 119h18"
                    stroke="var(--color-primary-300)"
                    strokeLinecap="round"
                    strokeWidth="5"
                />
            </g>
        </Drawing>
    );
}
