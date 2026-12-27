import { Drawing, type DrawingProps } from './drawing';

export function Envelope({ className }: DrawingProps) {
    return (
        <Drawing className={className} viewBox="0 0 190 160">
            <path
                d="M14 60 95 6l81 54v84a10 10 0 0 1-10 10H24a10 10 0 0 1-10-10z"
                fill="var(--color-primary-800)"
            />
            <rect
                data-part="letter"
                fill="var(--color-white)"
                height="108"
                rx="7"
                stroke="var(--color-primary-300)"
                strokeWidth="4"
                width="118"
                x="36"
                y="20"
            />
            <path
                d="M54 44h82M54 62h82M54 80h50"
                data-part="lines"
                fill="none"
                stroke="var(--color-primary-300)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="7"
            />
            <path
                d="M14 62l81 52 81-52v82a10 10 0 0 1-10 10H24a10 10 0 0 1-10-10z"
                fill="var(--color-primary-500)"
            />
            <path
                d="M14 144 78 98l17 12 17-12 64 46a10 10 0 0 1-10 10H24a10 10 0 0 1-10-10z"
                fill="var(--color-primary-600)"
            />
        </Drawing>
    );
}
