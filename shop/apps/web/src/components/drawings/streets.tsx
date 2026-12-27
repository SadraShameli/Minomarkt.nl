import { Drawing, type DrawingProps } from './drawing';

export function Streets({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="100%"
            preserveAspectRatio="xMidYMid slice"
            viewBox="0 0 900 640"
            width="100%"
        >
            <path d="M0 0h900v640H0z" fill="var(--color-primary-200)" />
            <path
                d="M560 390l150-40 80 130-120 100-140-60z"
                fill="var(--color-primary-300)"
            />
            <path
                d="M70 60l170-20 30 130-150 60z"
                fill="var(--color-primary-300)"
            />
            <path
                d="M-20 560c160-70 210 10 360-40s190-20 260 130"
                fill="none"
                stroke="var(--color-primary-400)"
                strokeWidth="46"
            />
            <path
                d="M-20 300l420 20 520-70M330-20l70 340 40 340M640-20l-20 310 100 370M-20 150l370 -20 290 60 300-60M160-20l-20 320 60 360M400 320l240 160 280 30M-20 440l250-20 170-100"
                fill="none"
                stroke="var(--color-white)"
                strokeLinejoin="round"
                strokeWidth="22"
            />
            <path
                d="M480 305l-20 -160M530 300l20 105M250 310l-10-175M280 415l20 110M760 270l40-125M780 265l20 235M70 300l-10 130M500 145l20-165"
                fill="none"
                stroke="var(--color-white)"
                strokeLinejoin="round"
                strokeWidth="11"
            />
        </Drawing>
    );
}
