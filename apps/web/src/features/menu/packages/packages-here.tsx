'use client';

import { FilterName } from '@minomarkt/shared/values/measuring';
import { useTranslations } from 'next-intl';
import {
    createContext,
    type ReactNode,
    useContext,
    useMemo,
    useState,
} from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { AddressHere } from '~/components/page/address-here';
import { List, ListResults } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { ListEmpty } from '~/components/page/list-empty';
import { ListStatus } from '~/components/page/list-status';
import { ListTitle } from '~/components/page/list-title';
import { Pager } from '~/components/page/pager';
import { MeasureResults } from '~/features/menu/measure-lists';
import { MenuNowPlace } from '~/features/menu/menu-now';
import { parametersOf } from '~/lib/list-question';
import { routes } from '~/lib/routes';
import { cn } from '~/lib/utils';

import { MovingTiles } from './moving-tiles';
import { PackageTile } from './package-tile';
import { PackagesBag } from './packages-bag';
import {
    type PackagesBase,
    PackagesParameter,
    type PackagesView,
    packagesView,
} from './packages-view';
import { tilesFor, TileShape } from './tile-plan';

type Drawings = Readonly<Record<string, ReactNode>>;

const ANSWERED = { waitsFor: null } as const;

const ROW_LOOK = {
    choice: 'min-h-[50px] h-auto gap-1.5 pe-3.5 ps-1.5 font-semibold desktop:min-h-[60px] desktop:gap-2 desktop:pe-5 desktop:ps-2.5',
    row: 'mx-0 flex-wrap overflow-visible px-0 py-0 desktop:flex-none desktop:py-0',
} as const;

const SPANS: Readonly<Record<TileShape, string>> = {
    [TileShape.Big]: 'col-span-full desktop:row-span-2 xl:col-span-2',
    [TileShape.Full]: 'col-span-full desktop:row-span-2',
    [TileShape.Slim]: 'desktop:col-span-2 desktop:row-span-2 xl:col-span-1',
    [TileShape.Wide]: 'desktop:col-span-2 desktop:row-span-2 xl:row-span-1',
};

const ViewContext = createContext<PackagesView | null>(null);

function usePackages(): PackagesView {
    const view = useContext(ViewContext);
    if (view === null) {
        throw new Error('A part of the packages stands outside their view');
    }
    return view;
}

export function PackagesHere({
    base,
    children,
    search: firstSearch,
}: {
    readonly base: PackagesBase;
    readonly children: ReactNode;
    readonly search: string;
}) {
    const common = useTranslations('common');
    const t = useTranslations('menu');
    const [search, setSearch] = useState(firstSearch);
    const view = useMemo(
        () => packagesView(base, parametersOf(search), { common, t }),
        [base, common, search, t],
    );

    return (
        <ViewContext value={view}>
            <AddressHere onRead={setSearch} />
            <List answeredHere={ANSWERED}>
                <MenuNowPlace>{children}</MenuNowPlace>
            </List>
        </ViewContext>
    );
}

export function OpeningBag({ pictures }: { readonly pictures: Drawings }) {
    const { active, choices } = usePackages();

    return (
        <PackagesBag
            active={active.join(',')}
            choices={choices}
            parameter={PackagesParameter.Categories}
            pictures={pictures}
        />
    );
}

export function PackagesFilter({
    className,
    drawings,
    question,
}: {
    readonly className: string;
    readonly drawings: Drawings;
    readonly question: string;
}) {
    const t = useTranslations('menu.packages');
    const { choices, clearLabel, count, isFiltered, packages, word } =
        usePackages();

    return (
        <>
            <ListBar
                choices={{
                    items: choices.map(
                        ({
                            drawing,
                            isActive,
                            isAvailable,
                            label,
                            url,
                            value,
                        }) => ({
                            isActive,
                            isAvailable,
                            label,
                            picture: drawings[drawing],
                            url,
                            value,
                        }),
                    ),
                    label: question,
                    look: ROW_LOOK,
                    parameter: PackagesParameter.Categories,
                }}
                className={className}
                search={{
                    parameter: PackagesParameter.Word,
                    placeholder: t('search'),
                    value: word,
                }}
                url={routes.packages}
            />
            <ListStatus
                className="mt-0 mb-0 desktop:mt-0 desktop:mb-0"
                clearLabel={clearLabel}
                count={count}
                isClearShown={isFiltered && packages.length > 0}
                url={routes.packages}
            />
        </>
    );
}

export function PackageTiles({
    drawings,
    pageWords,
    pictures,
}: {
    readonly drawings: Drawings;
    readonly pageWords: string;
    readonly pictures: Drawings;
}) {
    const t = useTranslations('menu.packages');
    const { active, addresses, advice, clearLabel, packages, page, word } =
        usePackages();
    const looks = tilesFor(packages.length);
    const tiles = packages.flatMap((offered, index) => {
        const look = looks[index];
        return look
            ? [
                  {
                      className: cn('min-w-0', SPANS[look.shape]),
                      content: (
                          <Enter
                              className="h-full min-w-0"
                              effect={EntranceEffect.Tile}
                          >
                              <PackageTile
                                  drawings={drawings}
                                  isFirst={index === 0}
                                  look={look}
                                  offered={offered}
                                  pictures={pictures}
                              />
                          </Enter>
                      ),
                      id: offered.id,
                  },
              ]
            : [];
    });

    return (
        <ListResults>
            {packages.length === 0 ? (
                <ListEmpty
                    clearLabel={clearLabel}
                    heading={<h2 />}
                    text={advice}
                    title={t('none')}
                    url={routes.packages}
                />
            ) : (
                <MovingTiles key={page} tiles={tiles} />
            )}
            <Pager addresses={addresses} current={page} label={t('pages')} />
            <ListTitle page={page} words={pageWords} />
            <MeasureResults
                filters={{
                    [FilterName.BundleCategory]: active,
                    [FilterName.BundleSearch]: word === '' ? [] : [word],
                }}
                results={packages.map(({ id }) => id).join(',')}
            />
        </ListResults>
    );
}
