import { Drawing, type DrawingProps } from './drawing';
import { WholeCookie } from './whole-cookie';

export function Cookie({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="176"
            viewBox="0 0 184 176"
            width="184"
        >
            <path
                d="M88 4a80 80 0 1 0 78 98 24 24 0 0 1-28-22 25 25 0 0 1-28-30A26 26 0 0 1 88 4z"
                fill="var(--color-primary-700)"
                transform="translate(0 7)"
            />
            <path
                d="M88 4a80 80 0 1 0 78 98 24 24 0 0 1-28-22 25 25 0 0 1-28-30A26 26 0 0 1 88 4z"
                fill="var(--color-primary-400)"
            />
            <path
                d="M84 18a66 66 0 1 0 66 88 36 36 0 0 1-22-18 38 38 0 0 1-31-36A38 38 0 0 1 84 18z"
                fill="var(--color-primary-300)"
            />
            <g data-part="whole-cookie" display="none">
                <WholeCookie />
            </g>
            <circle cx="58" cy="54" fill="var(--color-primary-800)" r="12" />
            <circle cx="42" cy="96" fill="var(--color-primary-900)" r="10" />
            <circle cx="82" cy="88" fill="var(--color-primary-800)" r="13" />
            <circle cx="72" cy="132" fill="var(--color-primary-900)" r="11" />
            <circle cx="114" cy="122" fill="var(--color-primary-800)" r="12" />
            <circle
                cx="142"
                cy="28"
                data-part="crumb"
                fill="var(--color-primary-400)"
                r="9"
            />
            <circle
                cx="166"
                cy="56"
                data-part="crumb"
                fill="var(--color-primary-500)"
                r="6"
            />
            <path
                d="M54 50l5-3M78 84l5-3M110 118l5-3"
                stroke="var(--color-primary-600)"
                strokeLinecap="round"
                strokeWidth="4"
            />
        </Drawing>
    );
}
