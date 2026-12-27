import type { Category, Dish } from '@minomarkt/shared/shapes/catalogue';
import { FilterName } from '@minomarkt/shared/values/measuring';
import { useLocale, useTranslations } from 'next-intl';

import { DRAWINGS } from '~/components/drawings';
import { NamedDrawing } from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { List, ListResults } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { ListEmpty } from '~/components/page/list-empty';
import { ListStatus } from '~/components/page/list-status';
import { PageTitle } from '~/components/page/page-title';
import { Pager } from '~/components/page/pager';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { Trail, type TrailLink } from '~/components/page/trail';
import {
    type PickupSettings,
    pickupTexts,
} from '~/features/dish/page/pickup-texts';
import { MeasureResults } from '~/features/menu/measure-lists';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { MovingTiles } from './moving-tiles';
import { PackageTile } from './package-tile';
import { PackagesBag } from './packages-bag';
import { PackagesParameter, type PackagesView } from './packages-selection';
import { tilesFor, TileShape } from './tile-plan';

interface PackagesScreenProps {
    readonly categories: readonly Category[];
    readonly dishes: readonly Dish[];
    readonly question: string;
    readonly settings: PickupSettings;
    readonly text: string;
    readonly title: string;
    readonly trail: readonly TrailLink[];
    readonly view: PackagesView;
}

const { Card, Pop, Rise, Tile, Title } = EntranceEffect;

const [trailBeat = 0, titleBeat = 0, textBeat = 0, choicesBeat = 0] = beatsOf([
    Rise,
    Title,
    Rise,
    Pop,
]);

const BOX = 'rounded-[28px] desktop:rounded-[40px]';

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

const STEP_GROUNDS = [
    'bg-primary-100',
    'bg-primary-200',
    'bg-primary-100',
    'bg-primary-950 text-white',
] as const;

function PackagesOpening({
    text,
    title,
    trail,
    view: { active, choices },
}: Pick<PackagesScreenProps, 'text' | 'title' | 'trail' | 'view'>) {
    const pictures = Object.fromEntries(
        [...new Set(choices.flatMap(({ packed }) => packed))].map((name) => [
            name,
            DRAWINGS[name].picture,
        ]),
    );

    return (
        <header
            className={cn(
                BOX,
                'grid min-w-0 grid-cols-[minmax(0,1fr)] overflow-clip bg-primary-950 px-[22px] pt-6 text-white focus-on-dark desktop:px-11 desktop:pt-9 xl:min-h-[380px] xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:pe-0',
            )}
            data-tone={PanelTone.Dark}
        >
            <div className="@container flex min-w-0 flex-col gap-3 xl:justify-between xl:gap-6 xl:pb-11">
                <div>
                    <Trail
                        beat={trailBeat}
                        className="text-primary-200"
                        links={trail}
                    />
                    <PageTitle
                        beat={titleBeat}
                        className="leading-[0.96] tracking-[-0.045em] [--fit-size:43px] [--title-inset:0px] desktop:[--fit-size:52px] low:[--fit-size:52px]"
                        title={title}
                    />
                </div>
                <Enter
                    beat={textBeat}
                    className="text-[16px] text-primary-200 desktop:text-[17px]"
                    effect={Rise}
                    render={<p />}
                >
                    {unbroken(text)}
                </Enter>
            </div>
            <div className="relative mt-2.5 h-[250px] min-w-0 desktop:h-[280px] xl:mt-0 xl:h-auto">
                <PackagesBag
                    active={active.join(',')}
                    choices={choices.map(({ packed, value }) => ({
                        packed,
                        value,
                    }))}
                    parameter={PackagesParameter.Categories}
                    pictures={pictures}
                />
            </div>
        </header>
    );
}

function PackagesPicker({
    question,
    view,
}: Pick<PackagesScreenProps, 'question' | 'view'>) {
    const t = useTranslations('menu.packages');

    return (
        <div
            className={cn(
                BOX,
                'flex min-w-0 flex-col justify-between gap-3.5 bg-primary-200 px-[22px] py-6 desktop:gap-5 desktop:px-11 desktop:py-9',
            )}
            data-tone={PanelTone.Sand}
        >
            <p
                aria-hidden
                className="text-[28px] leading-[1.04] font-extrabold tracking-[-0.03em] text-balance desktop:text-[44px]"
            >
                {unbroken(question)}
            </p>
            <ListBar
                choices={{
                    items: view.choices.map(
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
                            picture: (
                                <Enter
                                    beat={choicesBeat}
                                    className="flex-none"
                                    effect={Pop}
                                    render={<span />}
                                >
                                    <NamedDrawing
                                        className={cn(
                                            'size-9 desktop:size-[42px] [&_svg]:size-full',
                                            drawing === DrawingName.Takeaway &&
                                                'p-1.5 desktop:p-[7px]',
                                        )}
                                        name={drawing}
                                    />
                                </Enter>
                            ),
                            url,
                            value,
                        }),
                    ),
                    label: question,
                    look: ROW_LOOK,
                    parameter: PackagesParameter.Categories,
                }}
                className="gap-3 [--list-field-hover:var(--color-white)] in-data-[tone=sand]:[--list-field:var(--color-primary-50)] desktop:grid desktop:gap-4"
                search={{
                    parameter: PackagesParameter.Word,
                    placeholder: t('search'),
                    value: view.word,
                }}
                url={routes.packages}
            />
            <ListStatus
                className="mt-0 mb-0 desktop:mt-0 desktop:mb-0"
                clearLabel={view.clearLabel}
                count={view.count}
                isClearShown={view.isFiltered && view.packages.length > 0}
                url={routes.packages}
            />
        </div>
    );
}

function PickupSteps({ settings }: Pick<PackagesScreenProps, 'settings'>) {
    const t = useTranslations('dish');
    const compose = useTranslations('menu.packages')('compose');
    const { collect, moment } = pickupTexts(settings, {
        common: useTranslations('common'),
        locale: useLocale(),
        t,
    });
    const steps = [
        {
            drawing: DrawingName.Takeaway,
            text: t('pickup.compose'),
            title: compose,
        },
        { ...moment, drawing: DrawingName.Clock },
        { ...collect, drawing: DrawingName.Route },
        {
            drawing: DrawingName.Butcher,
            text: t('pickup.halal.text'),
            title: t('pickup.halal.title'),
        },
    ];

    return (
        <ul className="mt-2 grid gap-2 desktop:mt-4 desktop:grid-cols-2 desktop:gap-4 xl:grid-cols-4">
            {steps.map(({ drawing, text, title }, place) => (
                <Enter
                    className={cn(
                        BOX,
                        'grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-4 px-5 py-[18px] desktop:block desktop:px-7 desktop:pt-6.5 desktop:pb-7.5',
                        STEP_GROUNDS[place],
                    )}
                    data-drawing-area=""
                    effect={Card}
                    key={title}
                    render={<li />}
                >
                    <NamedDrawing
                        className="row-span-2 size-[72px] desktop:mb-[18px] desktop:size-[92px] [&_svg]:size-full"
                        name={drawing}
                    />
                    <h3 className="self-end text-[20px] leading-[1.04] font-extrabold tracking-[-0.03em] desktop:mb-2 desktop:text-[24px]">
                        {unbroken(title)}
                    </h3>
                    <p className="self-start text-[16px] leading-[1.35] desktop:text-[17px]">
                        {unbroken(text)}
                    </p>
                </Enter>
            ))}
        </ul>
    );
}

export function PackagesScreen({
    categories,
    dishes,
    question,
    settings,
    text,
    title,
    trail,
    view,
}: PackagesScreenProps) {
    const t = useTranslations('menu.packages');
    const packages = useTranslations('common.package')('title');
    const looks = tilesFor(view.packages.length);
    const tiles = view.packages.flatMap((offered, index) => {
        const look = looks[index];
        return look
            ? [
                  {
                      className: cn('min-w-0', SPANS[look.shape]),
                      content: (
                          <Enter className="h-full min-w-0" effect={Tile}>
                              <PackageTile
                                  categories={categories}
                                  dishes={dishes}
                                  isFirst={index === 0}
                                  look={look}
                                  offered={offered}
                              />
                          </Enter>
                      ),
                      id: offered.id,
                  },
              ]
            : [];
    });

    return (
        <List>
            <Panels>
                <Panel
                    aria-label={packages}
                    className="first:pt-[78px] max-desktop:px-3 desktop:first:pt-28"
                >
                    <div className="grid grid-cols-[minmax(0,1fr)] gap-2 desktop:gap-4 xl:grid-cols-2">
                        <PackagesOpening
                            text={text}
                            title={title}
                            trail={trail}
                            view={view}
                        />
                        <PackagesPicker question={question} view={view} />
                    </div>
                    <MeasureResults
                        filters={{
                            [FilterName.BundleCategory]: view.active,
                            [FilterName.BundleSearch]:
                                view.word === '' ? [] : [view.word],
                        }}
                        results={view.packages.map(({ id }) => id).join(',')}
                    />
                    <div
                        className="mt-2 scroll-mt-[78px] desktop:mt-4 desktop:scroll-mt-28"
                        data-slot="list-start"
                    >
                        <ListResults>
                            {view.packages.length === 0 ? (
                                <ListEmpty
                                    clearLabel={view.clearLabel}
                                    heading={<h2 />}
                                    text={view.advice}
                                    title={t('none')}
                                    url={routes.packages}
                                />
                            ) : (
                                <MovingTiles key={view.page} tiles={tiles} />
                            )}
                            <Pager
                                addresses={view.addresses}
                                current={view.page}
                                label={t('pages')}
                            />
                        </ListResults>
                    </div>
                    <PickupSteps settings={settings} />
                </Panel>
            </Panels>
        </List>
    );
}
