import type { Package } from '@minomarkt/shared/shapes/catalogue';

import { useTranslations } from 'next-intl';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import type { PageLink } from '~/components/page/arrow-link';
import { MovingRow } from '~/components/page/moving-row';

import {
    looksInRow,
    PackageCard,
    type PackageTone,
    type PackedDish,
} from './package-card';
import { RowTitle } from './row-title';

interface PackageRowProps {
    readonly dishes: readonly PackedDish[];
    readonly link?: PageLink;
    readonly packages: readonly Package[];
    readonly text?: string;
    readonly title: string;
    readonly tones?: readonly PackageTone[];
}

const CARD_WIDTH =
    'w-[calc((100vw-var(--spacing-gutter))/1.11-12px)] flex-[1_0_auto] only:w-full min-[480px]:max-desktop:not-only:w-[calc((100vw-var(--spacing-gutter))/1.5-12px)] min-[640px]:max-desktop:not-only:w-[calc((100vw-var(--spacing-gutter))/1.75-12px)] desktop:not-only:w-[calc((100vw-var(--spacing-gutter))/2.3-20px)] min-[1100px]:not-only:w-[calc((100vw-var(--spacing-gutter))/2.8-20px)] min-[1600px]:not-only:w-[calc((100vw-var(--spacing-gutter))/3.3-20px)] min-[2200px]:not-only:w-[calc((100vw-var(--spacing-gutter))/3.7-20px)]';

export function PackageRow({
    dishes,
    link,
    packages,
    text,
    title,
    tones,
}: PackageRowProps) {
    const t = useTranslations('common.package');
    if (packages.length === 0) {
        return null;
    }
    const looks = looksInRow(packages.length, tones);

    return (
        <MovingRow
            card={<Enter effect={EntranceEffect.Card} render={<li />} />}
            cardClassName={CARD_WIDTH}
            heading={<RowTitle>{title}</RowTitle>}
            label={title}
            link={link}
            names={{ next: t('next'), previous: t('previous') }}
            text={text}
        >
            {packages.flatMap((offered, index) => {
                const look = looks[index];
                return look
                    ? [
                          <PackageCard
                              dishes={dishes}
                              key={offered.id}
                              look={look}
                              offered={offered}
                          />,
                      ]
                    : [];
            })}
        </MovingRow>
    );
}
