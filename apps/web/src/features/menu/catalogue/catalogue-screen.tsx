import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { LinkedWords } from '~/components/page/linked-words';
import { PAGE_IN_WORDS } from '~/components/page/page-in-words';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import { Photo } from '~/components/photo/photo';
import { CartLinkBar } from '~/features/menu/cart-link-bar';
import { DishPhoto } from '~/features/menu/dish-photo';
import { packageCardFacts } from '~/features/menu/package-card-facts';
import { PHOTO_SIZES } from '~/features/menu/photo-sizes';
import { RowTitle } from '~/features/menu/row-title';
import { OffersStrip, StripLook } from '~/features/offers';
import { withoutLinks } from '~/lib/link-in-text';
import { readSettings, readStatus } from '~/server/shop';

import { CatalogueOpening } from './catalogue-opening';
import { aboutPhoto, fittingPackages, splitText } from './catalogue-texts';
import { catalogueBreadcrumb } from './catalogue-trail';
import type { CatalogueBase } from './catalogue-view';
import {
    addressesOf,
    bagDrawings,
    categoryRows,
    chosenGroup,
} from './category-rows';
import { chosenCategories, filterDishes } from './filter-dishes';
import {
    CatalogueBar,
    CatalogueFace,
    CatalogueHere,
    CatalogueList,
    CataloguePackages,
    CategoryList,
} from './on-demand';
import type { Catalogue } from './read-catalogue';
import {
    EVERYTHING,
    pathOfPlace,
    type Selection,
    selectionAt,
} from './selection';

export interface PlaceTexts {
    readonly heading: string;
    readonly text: string;
    readonly title: string;
}

interface CatalogueScreenProps {
    readonly catalogue: Catalogue;
    readonly children?: ReactNode;
    readonly overview: {
        readonly text: ReactNode;
        readonly title: string;
    } | null;
    readonly packages: {
        readonly anchor?: string | undefined;
        readonly ids: readonly Id[];
        readonly title: string;
    } | null;
    readonly placeTexts: PlaceTexts | null;
    readonly title: string;
}

const SIDE_ROOM =
    '[--side-edge:max(16px,calc((100vw-1400px)/2))] [--side-room:calc(var(--side-edge)+var(--side-width)+36px)] [--side-width:290px]';

async function readShop() {
    const [settings, status] = await Promise.all([
        readSettings(),
        readStatus(),
    ]);
    if (isProblem(settings)) {
        throw new Error(`The settings gave no answer: ${settings.code}`);
    }
    if (isProblem(status)) {
        throw new Error(`The status gave no answer: ${status.code}`);
    }
    return { settings, status };
}

function faceSelections({ groups }: CatalogueBase): readonly Selection[] {
    return groups.map((group) => ({
        ...EVERYTHING,
        categories: addressesOf(group),
    }));
}

export async function CatalogueScreen({
    catalogue,
    children,
    overview,
    packages,
    placeTexts,
    title,
}: CatalogueScreenProps) {
    const { base, isAnswered, listed, menu, view } = catalogue;
    const { book, groups } = base;
    const [{ settings, status }, words, titles] = await Promise.all([
        readShop(),
        getTranslations('menu.catalogue'),
        getTranslations('findability.titles'),
    ]);
    const { place } = view.selection;
    const usual: Selection =
        place === null
            ? {
                  ...EVERYTHING,
                  categories:
                      chosenGroup(view.selection, groups) === null
                          ? view.selection.categories
                          : [],
              }
            : selectionAt(pathOfPlace(place, book), book);
    const ofGroups = place === null ? faceSelections(base) : [];
    const { first, rest } = splitText(placeTexts?.text ?? '');
    const rows = categoryRows(menu, listed, words);
    const about =
        placeTexts === null
            ? overview
            : rest.length > 0
              ? {
                    text: rest.map((part) => (
                        <p key={part}>
                            <LinkedWords>{part}</LinkedWords>
                        </p>
                    )),
                    title: placeTexts.heading,
                }
              : null;
    const photo = aboutPhoto(
        listed,
        filterDishes(listed, usual, menu.categories),
        placeTexts !== null,
    );

    const barDrawing = (selection: Selection) => {
        const [name] =
            chosenGroup(selection, groups) !== null ||
            chosenCategories(selection).length === 1
                ? bagDrawings(selection, groups, menu.categories)
                : [rows[0]?.drawing];
        return (
            name && (
                <NamedDrawing
                    className="size-full [&>svg]:size-full"
                    name={name}
                />
            )
        );
    };

    const opening = (selection: Selection) => {
        const group = place === null ? chosenGroup(selection, groups) : null;
        const { links } = catalogueBreadcrumb(
            { ...catalogue, book, groups, selection },
            placeTexts?.title,
        );
        return (
            <CatalogueOpening
                deliveryUrl={settings.restaurant.deliveryUrl}
                drawings={bagDrawings(selection, groups, menu.categories)}
                intro={group === null ? withoutLinks(first) : ''}
                status={status}
                title={group?.title ?? placeTexts?.title ?? title}
                trail={links.map(({ address, name }) =>
                    address === null
                        ? { title: name }
                        : { title: name, url: address },
                )}
            />
        );
    };

    const packageIdsFor = (selection: Selection): Id[] =>
        packages === null
            ? []
            : fittingPackages(menu, packages.ids, selection).map(
                  ({ id }) => id,
              );
    const usualIds = packageIdsFor(usual);
    const idsOfGroups = ofGroups.map(packageIdsFor);
    const shownIds = new Set([...usualIds, ...idsOfGroups.flat()]);

    return (
        <PartMessages parts={['menu']}>
            <CatalogueHere base={base} first={view} isAnswered={isAnswered}>
                <CatalogueBar
                    drawing={
                        <CatalogueFace
                            ofGroups={ofGroups.map(barDrawing)}
                            usual={barDrawing(usual)}
                        />
                    }
                    rows={rows.map((row) => ({
                        categories: row.categories,
                        count: row.count,
                        name: row.name,
                        opens: row.opens,
                        picture: (
                            <NamedDrawing
                                className="size-[38px] [&>svg]:size-full"
                                name={row.drawing}
                            />
                        ),
                    }))}
                />
                <Panels
                    className={`${SIDE_ROOM} min-[1001px]:grid min-[1001px]:grid-cols-1 min-[1001px]:grid-rows-[auto_1fr] min-[1001px]:[&>section]:col-start-1`}
                >
                    <CatalogueFace
                        ofGroups={ofGroups.map(opening)}
                        usual={opening(usual)}
                    />
                    <aside
                        aria-label={words('side')}
                        className="pointer-events-none relative z-11 ms-(--side-edge) mt-32 mb-22 hidden w-(--side-width) [grid-area:1/1/3/2] min-[1001px]:block max-[1000px]:[@media(scripting:none)]:pointer-events-auto max-[1000px]:[@media(scripting:none)]:m-0 max-[1000px]:[@media(scripting:none)]:block max-[1000px]:[@media(scripting:none)]:w-auto max-[1000px]:[@media(scripting:none)]:px-gutter max-[1000px]:[@media(scripting:none)]:pt-space-23-28 max-[1000px]:[@media(scripting:none)]:pb-panel"
                    >
                        <CategoryList
                            rows={rows.map((row) => ({
                                categories: row.categories,
                                count: row.count,
                                name: row.name,
                                opens: row.opens,
                                picture: (
                                    <span className="relative size-[calc(var(--side-row)-14px)] overflow-clip rounded-[9px]">
                                        {row.photo && (
                                            <Photo
                                                boxShape={1}
                                                photo={{
                                                    ...row.photo,
                                                    alternativeText: '',
                                                }}
                                                sizes={
                                                    PHOTO_SIZES.categoryInList
                                                }
                                            />
                                        )}
                                    </span>
                                ),
                            }))}
                        />
                    </aside>
                    <CatalogueList
                        pageWords={titles('page', { page: PAGE_IN_WORDS })}
                    />
                    <OffersStrip look={StripLook.Table} />
                    {packages !== null && (
                        <CataloguePackages
                            anchor={packages.anchor}
                            cards={menu.packages
                                .filter(({ id }) => shownIds.has(id))
                                .map((offered) =>
                                    packageCardFacts(offered, menu.dishes),
                                )}
                            idsOfGroups={idsOfGroups}
                            title={packages.title}
                            usualIds={usualIds}
                        />
                    )}
                    {about !== null && (
                        <Panel
                            className="grid items-center gap-5 desktop:grid-cols-2 desktop:gap-16"
                            tone={PanelTone.Sand}
                        >
                            <div>
                                <RowTitle>{about.title}</RowTitle>
                                <Enter
                                    className="mt-4 grid max-w-[36em] gap-[11px] text-pretty desktop:mt-7 desktop:gap-4 desktop:text-[20px] [&_a]:link-line-always [&_a]:font-bold"
                                    effect={EntranceEffect.Rise}
                                >
                                    {about.text}
                                </Enter>
                            </div>
                            {photo !== null && (
                                <Enter
                                    className="w-full max-desktop:-order-1 desktop:max-w-[540px] desktop:justify-self-end"
                                    effect={EntranceEffect.Drawing}
                                >
                                    <DishPhoto
                                        className="[--photo-corner:24px] desktop:[--photo-corner:44px]"
                                        photo={photo}
                                        sizes={PHOTO_SIZES.orderPageAbout}
                                    />
                                </Enter>
                            )}
                        </Panel>
                    )}
                    {children}
                </Panels>
                <CartLinkBar className="max-[1001px]:hidden" />
            </CatalogueHere>
        </PartMessages>
    );
}
