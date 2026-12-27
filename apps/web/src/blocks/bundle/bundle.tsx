import type { Package } from '@minomarkt/shared/shapes/catalogue';
import * as z from 'zod';

import { PACKAGES_PAGE } from '~/components/frame/page-addresses';
import { looksInRow, PackageCard } from '~/features/menu';
import { readMenu } from '~/server/shop';
import { ShopItemIds, Words } from '~/views/parts/block-values';
import { Section } from '~/views/parts/section';
import { answerOrNull } from '~/views/parts/shop-answer';
import type { BlockProps } from '~/views/types';

const Values = z.object({ packages: ShopItemIds, title: Words });

const MOST_PACKAGES = 6;
const ALL_PACKAGES = {
    isText: true,
    title: 'Bekijk alle pakketten',
    url: PACKAGES_PAGE,
} as const;

export function shownPackages(
    ids: readonly string[],
    packages: readonly Package[],
): Package[] {
    const shown =
        ids.length === 0
            ? packages.toSorted((one, other) => one.position - other.position)
            : [...new Set(ids)].flatMap((wantedId) =>
                  packages.filter(({ id }) => id === wantedId),
              );
    return shown.slice(0, MOST_PACKAGES);
}

export async function Bundle({ block }: BlockProps) {
    const { packages: ids, title } = Values.parse(block);
    const menu = answerOrNull(await readMenu());
    const packages = shownPackages(ids, menu?.packages ?? []);
    if (menu === null || packages.length === 0) {
        return null;
    }
    const looks = looksInRow(packages.length);

    return (
        <Section actions={[ALL_PACKAGES]} title={title}>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,var(--spacing-size-276-320)),1fr))] gap-space-14-16">
                {packages.flatMap((offered, place) => {
                    const look = looks[place];
                    return look
                        ? [
                              <li
                                  className="min-w-0 only:col-span-full"
                                  key={offered.id}
                              >
                                  <PackageCard
                                      dishes={menu.dishes}
                                      look={{ ...look, isInRow: false }}
                                      offered={offered}
                                  />
                              </li>,
                          ]
                        : [];
                })}
            </ul>
        </Section>
    );
}
