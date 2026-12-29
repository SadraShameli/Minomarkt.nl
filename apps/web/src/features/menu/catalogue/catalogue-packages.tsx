'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { useTranslations } from 'next-intl';

import { Panel, PanelTone } from '~/components/page/panels';
import { PackageTone } from '~/features/menu/package-card';
import type { PackageCardFacts } from '~/features/menu/package-card-facts';
import { PackageCardRow } from '~/features/menu/package-card-row';
import { routes } from '~/lib/routes';

import { useCatalogue } from './catalogue-here';
import { chosenGroup } from './category-rows';

export interface CataloguePackagesProps {
    readonly anchor: string | undefined;
    readonly cards: readonly PackageCardFacts[];
    readonly idsOfGroups: readonly (readonly Id[])[];
    readonly title: string;
    readonly usualIds: readonly Id[];
}

const TONES = [PackageTone.Sand] as const;

export function CataloguePackages({
    anchor,
    cards,
    idsOfGroups,
    title,
    usualIds,
}: CataloguePackagesProps) {
    const t = useTranslations('common');
    const {
        base: { groups },
        view: { selection },
    } = useCatalogue();
    const group = chosenGroup(selection, groups);
    const ids =
        (group === null ? undefined : idsOfGroups[groups.indexOf(group)]) ??
        usualIds;
    const shown = ids.flatMap(
        (id) => cards.find((offered) => offered.id === id) ?? [],
    );

    return (
        shown.length > 0 && (
            <Panel id={anchor} tone={PanelTone.Dark}>
                <PackageCardRow
                    cards={shown}
                    link={{ title: t('allPackages'), url: routes.packages }}
                    title={title}
                    tones={TONES}
                />
            </Panel>
        )
    );
}
