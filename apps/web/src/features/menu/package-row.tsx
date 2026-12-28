import type { Package } from '@minomarkt/shared/shapes/catalogue';
import { useTranslations } from 'next-intl';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import type { PageLink } from '~/components/page/arrow-link';
import { MovingRow } from '~/components/page/on-demand';

import { MenuNowPlace } from './menu-now';
import { looksInRow, PackageCard, type PackageTone } from './package-card';
import {
    type PackageCardFacts,
    packageCardFacts,
    type PackedDish,
} from './package-card-facts';
import { RowTitle } from './row-title';

interface PackageCardRowProps {
    readonly cards: readonly PackageCardFacts[];
    readonly link?: PageLink;
    readonly text?: string;
    readonly title: string;
    readonly tones?: readonly PackageTone[];
}

interface PackageRowProps extends Omit<PackageCardRowProps, 'cards'> {
    readonly dishes: readonly PackedDish[];
    readonly packages: readonly Package[];
}

const CARD_WIDTH =
    'w-[calc((100vw-var(--spacing-gutter))/1.11-12px)] flex-[1_0_auto] only:w-full min-[480px]:max-desktop:not-only:w-[calc((100vw-var(--spacing-gutter))/1.5-12px)] min-[640px]:max-desktop:not-only:w-[calc((100vw-var(--spacing-gutter))/1.75-12px)] desktop:not-only:w-[calc((100vw-var(--spacing-gutter))/2.3-20px)] min-[1100px]:not-only:w-[calc((100vw-var(--spacing-gutter))/2.8-20px)] min-[1600px]:not-only:w-[calc((100vw-var(--spacing-gutter))/3.3-20px)] min-[2200px]:not-only:w-[calc((100vw-var(--spacing-gutter))/3.7-20px)]';

export function PackageCardRow({
    cards,
    link,
    text,
    title,
    tones,
}: PackageCardRowProps) {
    const t = useTranslations('common.package');
    if (cards.length === 0) {
        return null;
    }
    const looks = looksInRow(cards.length, tones);

    return (
        <MenuNowPlace>
            <MovingRow
                card={<Enter effect={EntranceEffect.Card} render={<li />} />}
                cardClassName={CARD_WIDTH}
                heading={<RowTitle>{title}</RowTitle>}
                label={title}
                link={link}
                names={{ next: t('next'), previous: t('previous') }}
                text={text}
            >
                {cards.flatMap((offered, index) => {
                    const look = looks[index];
                    return look
                        ? [
                              <PackageCard
                                  key={offered.id}
                                  look={look}
                                  offered={offered}
                              />,
                          ]
                        : [];
                })}
            </MovingRow>
        </MenuNowPlace>
    );
}

export function PackageRow({ dishes, packages, ...row }: PackageRowProps) {
    return (
        <PackageCardRow
            {...row}
            cards={packages.map((offered) => packageCardFacts(offered, dishes))}
        />
    );
}
