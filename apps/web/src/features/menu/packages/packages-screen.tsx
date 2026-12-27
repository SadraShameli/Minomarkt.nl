import type { Dish, Photo } from '@minomarkt/shared/shapes/catalogue';
import { FilterName } from '@minomarkt/shared/shapes/measuring';

import { PACKAGES_PAGE } from '~/components/frame/page-addresses';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { List, ListResults } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { ListEmpty } from '~/components/page/list-empty';
import { ListStatus } from '~/components/page/list-status';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Pager } from '~/components/page/pager';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import type { TrailLink } from '~/components/page/trail';
import { DishPhoto } from '~/features/menu/dish-photo';
import { MeasureResults } from '~/features/menu/measure-lists';
import { looksInList, PackageCard } from '~/features/menu/package-card';
import { PHOTO_SIZES } from '~/features/menu/photo-sizes';
import { cn } from '~/lib/utils';

import { PackagesParameter, type PackagesView } from './packages-selection';

interface PackagesScreenProps {
    readonly dishes: readonly Dish[];
    readonly photo: Photo | null;
    readonly text: string;
    readonly title: string;
    readonly trail: readonly TrailLink[];
    readonly view: PackagesView;
}

const FIRST_BEAT = 0;

export function PackagesScreen({
    dishes,
    photo,
    text,
    title,
    trail,
    view,
}: PackagesScreenProps) {
    const looks = looksInList(view.packages.length);

    return (
        <Panels>
            <PageOpening
                className="min-h-0 pb-[18px] desktop:grid desktop:min-h-0 desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-center desktop:gap-x-10 desktop:pb-11 desktop:first:pt-[124px] low:first:pt-28 narrow:first:pt-[148px] [&_[data-slot=opening-text]]:max-w-[31em]"
                layout={OpeningLayout.Plain}
                picture={
                    photo && (
                        <Enter
                            beat={FIRST_BEAT}
                            className="max-desktop:hidden"
                            effect={EntranceEffect.Drawing}
                        >
                            <DishPhoto
                                className="w-[min(max(100svh-444px,300px),47vw,480px)] [--photo-corner:44px]"
                                photo={{
                                    ...photo,
                                    alternativeText:
                                        photo.alternativeText || title,
                                }}
                                sizes={`(max-width: 50em) 1px, ${PHOTO_SIZES.packagesPage}`}
                            />
                        </Enter>
                    )
                }
                text={text}
                title={title}
                tone={PanelTone.Dark}
                trail={trail}
            />
            <Panel
                aria-label="Pakketten"
                className="pt-[calc(var(--radius-panel)+20px)] desktop:pt-[calc(var(--radius-panel)+48px)]"
            >
                <List>
                    <ListBar
                        choices={view.choices}
                        search={{
                            parameter: PackagesParameter.Word,
                            placeholder: 'Zoek een pakket',
                            value: view.word,
                        }}
                        url={PACKAGES_PAGE}
                    />
                    <ListStatus
                        clearLabel={view.clearLabel}
                        count={view.count}
                        isClearShown={
                            view.isFiltered && view.packages.length > 0
                        }
                        url={PACKAGES_PAGE}
                    />
                    <MeasureResults
                        filters={{
                            [FilterName.BundleCategory]: view.active,
                            [FilterName.BundleSearch]:
                                view.word === '' ? [] : [view.word],
                        }}
                        results={view.packages.map(({ id }) => id).join(',')}
                    />
                    <ListResults>
                        {view.packages.length === 0 ? (
                            <ListEmpty
                                clearLabel={view.clearLabel}
                                heading={<h2 />}
                                text={view.advice}
                                title="Geen pakketten gevonden"
                                url={PACKAGES_PAGE}
                            />
                        ) : (
                            <ul className="grid grid-cols-1 gap-[11px] min-[640px]:grid-cols-2 desktop:gap-5">
                                {view.packages.flatMap((offered, index) => {
                                    const look = looks[index];
                                    return look
                                        ? [
                                              <Enter
                                                  className={cn(
                                                      'min-w-0',
                                                      look.isWide &&
                                                          'desktop:col-span-full',
                                                  )}
                                                  effect={EntranceEffect.Card}
                                                  key={offered.id}
                                                  render={<li />}
                                              >
                                                  <PackageCard
                                                      dishes={dishes}
                                                      heading="h2"
                                                      isFirst={index === 0}
                                                      look={look}
                                                      offered={offered}
                                                  />
                                              </Enter>,
                                          ]
                                        : [];
                                })}
                            </ul>
                        )}
                        <Pager
                            addresses={view.addresses}
                            current={view.page}
                            label="Paginering van pakketten"
                        />
                    </ListResults>
                </List>
            </Panel>
        </Panels>
    );
}
