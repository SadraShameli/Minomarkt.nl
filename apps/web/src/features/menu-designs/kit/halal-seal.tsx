import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { halalLetters } from '~/fonts/halal';
import { cn } from '~/lib/utils';

const MIDDLE = 100;
const RIM_RADIUS = 74;
const RIM_LENGTH = Math.round(2 * Math.PI * RIM_RADIUS - 6);
const RIM_REPEAT = 3;
const RIM_PATH = `M ${MIDDLE - RIM_RADIUS},${MIDDLE} a ${RIM_RADIUS},${RIM_RADIUS} 0 1,1 ${RIM_RADIUS * 2},0 a ${RIM_RADIUS},${RIM_RADIUS} 0 1,1 -${RIM_RADIUS * 2},0`;
const HALAL = 'HALAL';
const HALAL_IN_ARABIC = 'حلال';
const HALAL_ON_RIM = '100% HALAL •';

export function HalalSeal({ className }: { readonly className: string }) {
    const t = useTranslations('menuSheets');
    const id = useId();
    const maskId = `${id}-mask`;
    const rimId = `${id}-rim`;

    return (
        <span
            aria-label={t('halal')}
            className={cn('text-kit-heading inline-block shrink-0', className)}
            role="img"
        >
            <svg
                className="block size-full overflow-visible"
                direction="ltr"
                lang={DEFAULT_LOCALE}
                viewBox="0 0 200 200"
            >
                <defs>
                    <path d={RIM_PATH} id={rimId} />
                    <mask id={maskId}>
                        <rect className="fill-white" height="200" width="200" />
                        <text
                            className={cn('font-halal', halalLetters.variable)}
                            fontSize="48"
                            fontWeight="700"
                            textAnchor="middle"
                            x="100"
                            y="106"
                        >
                            {HALAL_IN_ARABIC}
                        </text>
                        <text
                            fontSize="15"
                            fontWeight="700"
                            letterSpacing="3.5"
                            textAnchor="middle"
                            x="102"
                            y="136"
                        >
                            {HALAL}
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
                            () => HALAL_ON_RIM,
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
