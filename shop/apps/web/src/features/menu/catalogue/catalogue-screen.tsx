import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { FilterName } from '@minomarkt/shared/shapes/measuring';
import type { ReactNode } from 'react';

import { type DrawingName, DRAWINGS } from '~/components/drawings';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { List } from '~/components/page/list';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { Photo } from '~/components/photo/photo';
import {
    type BreadcrumbPage,
    BreadcrumbKind,
    breadcrumbOf,
} from '~/features/findability';
import { unbroken } from '~/lib/unbroken';
import { readSettings, readStatus } from '~/server/shop';

import { DishPhoto } from '../dish-photo';
import { MeasureResults } from '../measure-lists';
import { PackageTone } from '../package-card';
import { PackageRow } from '../package-row';
import { PHOTO_SIZES } from '../photo-sizes';
import { RowTitle } from '../row-title';
import { CartLinkBar } from './cart-link-bar';
import { CatalogueBar } from './catalogue-bar';
import { CatalogueList } from './catalogue-list';
import { CatalogueOpening } from './catalogue-opening';
import {
    aboutPhoto,
    emptyNotice,
    fittingPackages,
    splitText,
} from './catalogue-texts';
import { CatalogueWishProvider } from './catalogue-wish';
import { CategoryList } from './category-list';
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
import type { CatalogueView } from './read-catalogue';
import {
    addressOfSelection,
    type CataloguePlace,
    LABEL_PLACES,
    PlaceKind,
} from './selection';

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
        readonly anchor?: string;
        readonly ids: readonly Id[];
        readonly title: string;
    } | null;
    readonly placeTexts: PlaceTexts | null;
    readonly title: string;
}

const BREADCRUMB_KINDS = {
    [PlaceKind.Allergen]: BreadcrumbKind.Term,
    [PlaceKind.Category]: BreadcrumbKind.Category,
    [PlaceKind.Diet]: BreadcrumbKind.Term,
    [PlaceKind.Ingredient]: BreadcrumbKind.Term,
    [PlaceKind.Tag]: BreadcrumbKind.Tag,
} as const satisfies Record<PlaceKind, BreadcrumbKind>;

const SIDE_ROOM =
    '[--side-edge:max(16px,calc((100vw-1400px)/2))] [--side-room:calc(var(--side-edge)+var(--side-width)+36px)] [--side-width:290px]';

function RowDrawing({
    className,
    name,
}: {
    readonly className: string;
    readonly name: DrawingName;
}) {
    const { movement, Picture } = DRAWINGS[name];

    return (
        <span aria-hidden className={className}>
            {movement === null ? (
                <Picture className="size-full" />
            ) : (
                <MovingDrawing className="size-full" movement={movement}>
                    <Picture className="size-full" />
                </MovingDrawing>
            )}
        </span>
    );
}

function breadcrumbPage(
    place: CataloguePlace | null,
    name: string,
    path: string,
    isGroup: boolean,
): BreadcrumbPage {
    const current = { address: path, name };
    if (place === null) {
        return isGroup
            ? { kind: BreadcrumbKind.CategoryGroup }
            : { above: [], current, kind: BreadcrumbKind.Page };
    }
    const kind = BREADCRUMB_KINDS[place.kind];
    return kind === BreadcrumbKind.Category
        ? { above: [], current, kind }
        : { current, kind };
}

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
        orderPageName,
        searched,
        selection,
        slice,
    } = catalogue;
    const { settings, status } = await readShop();
    const { place } = selection;
    const group = place === null ? chosenGroup(selection, groups) : null;
    const shownTitle = group?.title ?? placeTexts?.title ?? title;
    const { first, rest } = splitText(placeTexts?.text ?? '');
    const chosen = chosenFilters(selection, groups, book);
    const count = dishCountText(
        found.length,
        selection.categories,
        menu.categories,
    );
    const showsCategory = mixesCategories(found, selection);
    const rows = categoryRows(menu, listed);
    const [barDrawing] =
        chosenGroup(selection, groups) !== null ||
        chosenCategories(selection).length === 1
            ? bagDrawings(selection, groups, menu.categories)
            : [rows[0]?.drawing];
    const { links } = breadcrumbOf(
        breadcrumbPage(
            place,
            placeTexts?.title ?? orderPageName,
            addressOfSelection(selection, book),
            group !== null,
        ),
        { address: book.orderPage, name: orderPageName },
    );
    const about =
        placeTexts === null
            ? overview
            : rest.length > 0
              ? {
                    text: rest.map((part) => (
                        <p key={part}>{unbroken(part)}</p>
                    )),
                    title: placeTexts.heading,
                }
              : null;
    const photo = aboutPhoto(listed, found, placeTexts !== null);
    const offered =
        packages === null
            ? []
            : fittingPackages(menu, packages.ids, selection);

    return (
        <List className="contents">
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
                        intro={group === null ? first : ''}
                        status={status}
                        title={shownTitle}
                        trail={links.map(({ address, name }) =>
                            address === null
                                ? { title: name }
                                : { title: name, url: address },
                        )}
                    />
                    <aside
                        aria-label="Zoeken en kiezen"
                        className="pointer-events-none relative z-11 mt-32 mb-22 ml-(--side-edge) hidden w-(--side-width) [grid-area:1/1/3/2] min-[1001px]:block max-[1000px]:[@media(scripting:none)]:pointer-events-auto max-[1000px]:[@media(scripting:none)]:m-0 max-[1000px]:[@media(scripting:none)]:block max-[1000px]:[@media(scripting:none)]:w-auto max-[1000px]:[@media(scripting:none)]:px-gutter max-[1000px]:[@media(scripting:none)]:pt-space-28 max-[1000px]:[@media(scripting:none)]:pb-panel"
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
                                addressOfSelection(selection, book, index + 1),
                        )}
                        count={count}
                        depositMode={settings.ordering.depositMode}
                        dishes={slice.dishes.map((dish) => ({
                            category: showsCategory
                                ? menu.categories.find(
                                      ({ id }) => id === dish.categoryIds[0],
                                  )?.name
                                : undefined,
                            dish,
                        }))}
                        filters={catalogueFilters(searched, selection, menu)}
                        notice={emptyNotice(
                            selection,
                            chosen,
                            isAnswered,
                            book,
                        )}
                        orderPage={book.orderPage}
                        page={slice.page}
                    />
                    {packages !== null && offered.length > 0 && (
                        <Panel
                            id={packages.anchor}
                            tone={PanelTone.Dark}
                        >
                            <PackageRow
                                dishes={menu.dishes}
                                link={{
                                    title: 'Bekijk alle pakketten',
                                    url: '/pakketten/',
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
                                    className="mt-4 grid max-w-[36em] gap-[11px] text-pretty desktop:mt-7 desktop:gap-4 desktop:text-[20px] [&_a]:font-bold [&_a]:link-line-always"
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
                    results={slice.dishes.map(({ id }) => id).join()}
                />
                <CartLinkBar />
                <CatalogueBar
                    drawing={
                        barDrawing && (
                            <RowDrawing className="size-full" name={barDrawing} />
                        )
                    }
                    rows={rows.map((row) => ({
                        categories: row.categories,
                        count: row.count,
                        name: row.name,
                        picture: (
                            <RowDrawing
                                className="size-[38px]"
                                name={row.drawing}
                            />
                        ),
                    }))}
                />
            </CatalogueWishProvider>
        </List>
    );
}
