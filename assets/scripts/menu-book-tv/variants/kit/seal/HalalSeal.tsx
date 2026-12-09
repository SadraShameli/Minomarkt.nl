import clsx from 'clsx';
import { useId } from 'react';

import { useLabels, MenuLabel } from '~/scripts/menu-book-tv/menu';

const RIM_RADIUS = 74;
const RIM_LENGTH = Math.round(2 * Math.PI * RIM_RADIUS - 6);
const RIM_REPEAT = 3;
const SEAL_FONT = "'Mino TV Sans', sans-serif";

export function HalalSeal({ className }: { className: string }) {
    const id = useId();
    const labels = useLabels();
    const rimText = Array.from(
        { length: RIM_REPEAT },
        () => `${labels.text(MenuLabel.HalalRim)} •`,
    ).join(' ');
    const rimId = `${id}-rim`;
    const maskId = `${id}-mask`;

    return (
        <span
            aria-label={labels.text(MenuLabel.HalalPromise)}
            className={clsx('mino-tv-seal', className)}
            role="img"
        >
            <svg className="mino-tv-seal__mark" viewBox="0 0 200 200">
                <defs>
                    <path
                        d={`M ${100 - RIM_RADIUS},100 a ${RIM_RADIUS},${RIM_RADIUS} 0 1,1 ${RIM_RADIUS * 2},0 a ${RIM_RADIUS},${RIM_RADIUS} 0 1,1 -${RIM_RADIUS * 2},0`}
                        id={rimId}
                    />
                    <mask id={maskId}>
                        <rect fill="white" height="200" width="200" />
                        <text
                            fill="black"
                            fontFamily="Vazirmatn, Tahoma, sans-serif"
                            fontSize="48"
                            fontWeight="700"
                            textAnchor="middle"
                            x="100"
                            y="106"
                        >
                            حلال
                        </text>
                        <text
                            fill="black"
                            fontFamily={SEAL_FONT}
                            fontSize="15"
                            fontWeight="700"
                            letterSpacing="3.5"
                            textAnchor="middle"
                            x="102"
                            y="136"
                        >
                            {labels.text(MenuLabel.Halal)}
                        </text>
                    </mask>
                </defs>
                <circle
                    cx="100"
                    cy="100"
                    fill="none"
                    r="97"
                    stroke="currentColor"
                    strokeWidth="4"
                />
                <text
                    fill="currentColor"
                    fontFamily={SEAL_FONT}
                    fontSize="15"
                    fontWeight="700"
                    lengthAdjust="spacing"
                    textLength={RIM_LENGTH}
                >
                    <textPath href={`#${rimId}`}>{rimText}</textPath>
                </text>
                <circle
                    cx="100"
                    cy="100"
                    fill="currentColor"
                    mask={`url(#${maskId})`}
                    r="60"
                />
            </svg>
        </span>
    );
}
