import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { FilterName } from '@minomarkt/shared/values/measuring';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { LinkedWords } from '~/components/page/linked-words';
import { List } from '~/components/page/list';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import { Photo } from '~/components/photo/photo';
import { DishPhoto } from '~/features/menu/dish-photo';
import { MeasureResults } from '~/features/menu/measure-lists';
import { PackageTone } from '~/features/menu/package-card';
import { PackageRow } from '~/features/menu/package-row';
import { PHOTO_SIZES } from '~/features/menu/photo-sizes';
import { RowTitle } from '~/features/menu/row-title';
import { ShownDish } from '~/features/menu/shown-dish';
import { withoutLinks } from '~/lib/link-in-text';
import { routes } from '~/lib/routes';
import { readSettings, readStatus } from '~/server/shop';

import { CartLinkBar } from './cart-link-bar';
import { CatalogueOpening } from './catalogue-opening';
import {
    aboutPhoto,
    emptyNotice,
    fittingPackages,
    splitText,
} from './catalogue-texts';
import { catalogueBreadcrumb } from './catalogue-trail';
import {
    bagDrawings,
    categoryRows,
    chosenFilters,
    chosenGroup,
} from './category-rows';
import {
    catalogueFilters,
    chosenCategories,
    dishCountText,
    mixesCategories,
} from './filter-dishes';
import {
    CatalogueBar,
    CatalogueList,
    CatalogueWishProvider,
    CategoryList,
} from './on-demand';
import type { CatalogueView } from './read-catalogue';
import { addressOfSelection, LABEL_PLACES } from './selection';

export interface PlaceTexts {
    readonly heading: string;
    readonly text: string;
    readonly title: string;
}

interface CatalogueScreenProps {
    readonly catalogue: CatalogueView;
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

export async function CatalogueScreen({
    catalogue,
    children,
    overview,
    packages,
    placeTexts,
    title,
}: CatalogueScreenProps) {
    const {
        book,
        found,
        groups,
        isAnswered,
        listed,
        menu,
        searched,
        selection,
        slice,
    } = catalogue;
    const [{ settings, status }, t, common, labels, locale] = await Promise.all(
        [
            readShop(),
            getTranslations('menu'),
            getTranslations('common'),
            getTranslations('common.dish.labels'),
            getLocale(),
        ],
    );
    const [counts, words] = await Promise.all([
        getTranslations('common.count'),
        getTranslations('menu.catalogue'),
    ]);
    const { place } = selection;
    const group = place === null ? chosenGroup(selection, groups) : null;
    const shownTitle = group?.title ?? placeTexts?.title ?? title;
    const { first, rest } = splitText(placeTexts?.text ?? '');
    const chosen = chosenFilters(selection, groups, book, labels);
    const count = dishCountText(
        found.length,
        selection.categories,
        menu.categories,
        counts,
    );
    const showsCategory = mixesCategories(found, selection);
    const rows = categoryRows(menu, listed, words);
    const [barDrawing] =
        chosenGroup(selection, groups) !== null ||
        chosenCategories(selection).length === 1
            ? bagDrawings(selection, groups, menu.categories)
            : [rows[0]?.drawing];
    const { links } = catalogueBreadcrumb(catalogue, placeTexts?.title);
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
    const photo = aboutPhoto(listed, found, placeTexts !== null);
    const offered =
        packages === null ? [] : fittingPackages(menu, packages.ids, selection);

    return (
        <PartMessages parts={['menu']}>
            <List className="contents" hasFailed={!isAnswered}>
                <CatalogueWishProvider
                    book={book}
                    groups={groups}
                    selection={selection}
                >
                    <Panels
                        className={`${SIDE_ROOM} min-[1001px]:grid min-[1001px]:grid-cols-1 min-[1001px]:grid-rows-[auto_1fr] min-[1001px]:[&>section]:col-start-1`}
                    >
                        <CatalogueOpening
                            deliveryUrl={settings.restaurant.deliveryUrl}
                            drawings={bagDrawings(
                                selection,
                                groups,
                                menu.categories,
                            )}
                            intro={group === null ? withoutLinks(first) : ''}
                            status={status}
                            title={shownTitle}
                            trail={links.map(({ address, name }) =>
                                address === null
                                    ? { title: name }
                                    : { title: name, url: address },
                            )}
                        />
                        <aside
                            aria-label={words('side')}
                            className="pointer-events-none relative z-11 ms-(--side-edge) mt-32 mb-22 hidden w-(--side-width) [grid-area:1/1/3/2] min-[1001px]:block max-[1000px]:[@media(scripting:none)]:pointer-events-auto max-[1000px]:[@media(scripting:none)]:m-0 max-[1000px]:[@media(scripting:none)]:block max-[1000px]:[@media(scripting:none)]:w-auto max-[1000px]:[@media(scripting:none)]:px-gutter max-[1000px]:[@media(scripting:none)]:pt-space-23-28 max-[1000px]:[@media(scripting:none)]:pb-panel"
                        >
                            <CategoryList
                                count={count}
                                rows={rows.map((row) => ({
                                    categories: row.categories,
                                    count: row.count,
                                    name: row.name,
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
                            addresses={Array.from(
                                { length: slice.pages },
                                (_, index) =>
                                    addressOfSelection(
                                        selection,
                                        book,
                                        index + 1,
                                    ),
                            )}
                            count={count}
                            depositMode={settings.ordering.depositMode}
                            dishes={slice.dishes.map((dish) => ({
                                category: showsCategory
                                    ? menu.categories.find(
                                          ({ id }) =>
                                              id === dish.categoryIds[0],
                                      )?.name
                                    : undefined,
                                dish: ShownDish.parse(dish),
                            }))}
                            filters={catalogueFilters(
                                searched,
                                selection,
                                menu,
                                {
                                    labels,
                                    locale,
                                    t: words,
                                },
                            )}
                            notice={emptyNotice(
                                selection,
                                chosen,
                                isAnswered,
                                book,
                                t,
                                common,
                            )}
                            orderPage={book.orderPage}
                            page={slice.page}
                        />
                        {packages !== null && offered.length > 0 && (
                            <Panel id={packages.anchor} tone={PanelTone.Dark}>
                                <PackageRow
                                    dishes={menu.dishes}
                                    link={{
                                        title: common('allPackages'),
                                        url: routes.packages,
                                    }}
                                    packages={offered}
                                    title={packages.title}
                                    tones={[PackageTone.Sand]}
                                />
                            </Panel>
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
                    <MeasureResults
                        filters={{
                            [FilterName.ProductAllergens]: selection.allergens,
                            [FilterName.ProductCategory]: selection.categories,
                            [FilterName.ProductIngredients]:
                                selection.ingredients,
                            [FilterName.ProductLabels]: selection.labels.map(
                                (label) => LABEL_PLACES[label].address,
                            ),
                        }}
                        results={slice.dishes.map(({ id }) => id).join(',')}
                    />
                    <CartLinkBar />
                    <CatalogueBar
                        drawing={
                            barDrawing && (
                                <NamedDrawing
                                    className="size-full [&>svg]:size-full"
                                    name={barDrawing}
                                />
                            )
                        }
                        rows={rows.map((row) => ({
                            categories: row.categories,
                            count: row.count,
                            name: row.name,
                            picture: (
                                <NamedDrawing
                                    className="size-[38px] [&>svg]:size-full"
                                    name={row.drawing}
                                />
                            ),
                        }))}
                    />
                </CatalogueWishProvider>
            </List>
        </PartMessages>
    );
}
