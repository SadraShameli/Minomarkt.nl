import type { Package } from '@minomarkt/shared/shapes/catalogue';
import { getTranslations } from 'next-intl/server';
import * as z from 'zod';

import {
    looksInRow,
    MenuNowPlace,
    PackageCard,
    packageCardFacts,
} from '~/features/menu';
import { routes } from '~/lib/routes';
import { readMenu } from '~/server/shop';
import { ShopItemIds, Words } from '~/views/parts/block-values';
import { Section } from '~/views/parts/section';
import { answerOrNull } from '~/views/parts/shop-answer';
import type { BlockProps } from '~/views/types';

const Values = z.object({ packages: ShopItemIds, title: Words });

const MOST_PACKAGES = 6;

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
    const t = await getTranslations('common');
    const looks = looksInRow(packages.length);

    return (
        <Section
            actions={[
                {
                    isText: true,
                    title: t('allPackages'),
                    url: routes.packages,
                },
            ]}
            title={title}
        >
            <MenuNowPlace>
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
                                          look={{ ...look, isInRow: false }}
                                          offered={packageCardFacts(
                                              offered,
                                              menu.dishes,
                                          )}
                                      />
                                  </li>,
                              ]
                            : [];
                    })}
                </ul>
            </MenuNowPlace>
        </Section>
    );
}
