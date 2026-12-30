import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { DRAWINGS } from '~/components/drawings';
import { NamedDrawing } from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PAGE_IN_WORDS } from '~/components/page/page-in-words';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { Trail, type TrailLink } from '~/components/page/trail';
import {
    type PickupSettings,
    pickupTexts,
} from '~/features/dish/page/pickup-texts';
import { OffersStrip, StripLook } from '~/features/offers';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import {
    OpeningBag,
    PackagesFilter,
    PackagesHere,
    PackageTiles,
} from './packages-here';
import type { PackagesBase } from './packages-view';

interface PackagesScreenProps {
    readonly base: PackagesBase;
    readonly question: string;
    readonly search: string;
    readonly settings: PickupSettings;
    readonly text: string;
    readonly title: string;
    readonly trail: readonly TrailLink[];
}

const { Card, Pop, Rise, Title } = EntranceEffect;

const [trailBeat = 0, titleBeat = 0, textBeat = 0, choicesBeat = 0] = beatsOf([
    Rise,
    Title,
    Rise,
    Pop,
]);

const BOX = 'rounded-[28px] desktop:rounded-[40px]';

const STEP_GROUNDS = [
    'bg-primary-100',
    'bg-primary-200',
    'bg-primary-100',
    'bg-primary-950 text-white',
] as const;

function drawingsOf(
    names: readonly DrawingName[],
    draw: (name: DrawingName) => ReactNode,
): Record<string, ReactNode> {
    return Object.fromEntries(
        [...new Set(names)].map((name) => [name, draw(name)]),
    );
}

function PackagesOpening({
    pictures,
    text,
    title,
    trail,
}: Pick<PackagesScreenProps, 'text' | 'title' | 'trail'> & {
    readonly pictures: Readonly<Record<string, ReactNode>>;
}) {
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
                <OpeningBag pictures={pictures} />
            </div>
        </header>
    );
}

function PackagesPicker({
    base: { choices },
    question,
}: Pick<PackagesScreenProps, 'base' | 'question'>) {
    const drawings = drawingsOf(
        choices.map(({ drawing }) => drawing),
        (name) => (
            <Enter
                beat={choicesBeat}
                className="flex-none"
                effect={Pop}
                render={<span />}
            >
                <NamedDrawing
                    className={cn(
                        'size-9 desktop:size-[42px] [&_svg]:size-full',
                        name === DrawingName.Takeaway &&
                            'p-1.5 desktop:p-[7px]',
                    )}
                    name={name}
                />
            </Enter>
        ),
    );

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
            <PackagesFilter
                className="gap-3 [--list-field-hover:var(--color-white)] in-data-[tone=sand]:[--list-field:var(--color-primary-50)] desktop:grid desktop:gap-4"
                drawings={drawings}
                question={question}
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
    base,
    question,
    search,
    settings,
    text,
    title,
    trail,
}: PackagesScreenProps) {
    const packages = useTranslations('common.package')('title');
    const titles = useTranslations('findability.titles');
    const { choices, packages: shown } = base;
    const packed = shown.flatMap(({ drawn }) =>
        drawn.map(({ drawing }) => drawing),
    );
    const pictures = drawingsOf(
        [...choices.flatMap((choice) => choice.packed), ...packed],
        (name) => DRAWINGS[name].picture,
    );

    return (
        <PackagesHere base={base} search={search}>
            <Panels>
                <Panel
                    aria-label={packages}
                    className="first:pt-[78px] max-desktop:px-3 desktop:first:pt-28"
                >
                    <div className="grid grid-cols-[minmax(0,1fr)] gap-2 desktop:gap-4 xl:grid-cols-2">
                        <PackagesOpening
                            pictures={pictures}
                            text={text}
                            title={title}
                            trail={trail}
                        />
                        <PackagesPicker base={base} question={question} />
                    </div>
                    <div
                        className="mt-2 scroll-mt-[78px] desktop:mt-4 desktop:scroll-mt-28"
                        data-slot="list-start"
                    >
                        <PackageTiles
                            drawings={drawingsOf(packed, (name) => (
                                <NamedDrawing
                                    className="size-full [&_svg]:size-full"
                                    name={name}
                                />
                            ))}
                            pageWords={titles('page', { page: PAGE_IN_WORDS })}
                            pictures={pictures}
                        />
                    </div>
                    <PickupSteps settings={settings} />
                </Panel>
                <OffersStrip look={StripLook.Bag} />
            </Panels>
        </PackagesHere>
    );
}
