import { useId } from 'react';

import { cn } from '~/lib/utils';

import { word } from '../words';

const MIDDLE = 100;
const RIM_RADIUS = 74;
const RIM_LENGTH = Math.round(2 * Math.PI * RIM_RADIUS - 6);
const RIM_REPEAT = 3;
const RIM_PATH = `M ${MIDDLE - RIM_RADIUS},${MIDDLE} a ${RIM_RADIUS},${RIM_RADIUS} 0 1,1 ${RIM_RADIUS * 2},0 a ${RIM_RADIUS},${RIM_RADIUS} 0 1,1 -${RIM_RADIUS * 2},0`;
const HALAL_IN_ARABIC = 'حلال';

export function HalalSeal({ className }: { readonly className: string }) {
    const id = useId();
    const maskId = `${id}-mask`;
    const rimId = `${id}-rim`;

    return (
        <span
            aria-label={word('halal_promise')}
            className={cn(
                'inline-block shrink-0 text-kit-heading',
                className,
            )}
            role="img"
        >
            <svg
                className="block size-full overflow-visible"
                viewBox="0 0 200 200"
            >
                <defs>
                    <path d={RIM_PATH} id={rimId} />
                    <mask id={maskId}>
                        <rect
                            className="fill-white"
                            height="200"
                            width="200"
                        />
                        <text
                            className="fill-black font-halal"
                            fontSize="48"
                            fontWeight="700"
                            textAnchor="middle"
                            x="100"
                            y="106"
                        >
                            {HALAL_IN_ARABIC}
                        </text>
                        <text
                            className="fill-black"
                            fontSize="15"
                            fontWeight="700"
                            letterSpacing="3.5"
                            textAnchor="middle"
                            x="102"
                            y="136"
                        >
                            {word('halal')}
                        </text>
                    </mask>
                </defs>
                <circle
                    cx={MIDDLE}
                    cy={MIDDLE}
                    fill="none"
                    r="97"
                    stroke="currentColor"
                    strokeWidth="4"
                />
                <text
                    fill="currentColor"
                    fontSize="15"
                    fontWeight="700"
                    lengthAdjust="spacing"
                    textLength={RIM_LENGTH}
                >
                    <textPath href={`#${rimId}`}>
                        {Array.from(
                            { length: RIM_REPEAT },
                            () => `${word('halal_rim')} •`,
                        ).join(' ')}
                    </textPath>
                </text>
                <circle
                    cx={MIDDLE}
                    cy={MIDDLE}
                    fill="currentColor"
                    mask={`url(#${maskId})`}
                    r="60"
                />
            </svg>
        </span>
    );
}
