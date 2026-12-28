import type { ReactNode } from 'react';

import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PhotoOpens } from '~/components/motion/photo-opens';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { ArrowLink } from './arrow-link';
import {
    ActionButton,
    ACTIONS_ROW,
    type PageAction,
    PageActions,
} from './page-actions';
import { PageTitle } from './page-title';
import { Panel, PanelTone } from './panels';
import { Trail, type TrailLink } from './trail';

export const OpeningLayout = {
    Collage: 'collage',
    Framed: 'framed',
    Plain: 'plain',
    Split: 'split',
} as const;

export type OpeningLayout = (typeof OpeningLayout)[keyof typeof OpeningLayout];

interface LayoutLook {
    readonly actions?: string;
    readonly content?: string;
    readonly introduction?: string;
    readonly panel?: string;
    readonly text?: string;
    readonly title?: string;
    readonly trail?: string;
}

const WAITS_FOR_THE_REST = '[&:not(:has(~[data-opening-end]))]:invisible';

const LOOKS: Readonly<Record<OpeningLayout, LayoutLook>> = {
    [OpeningLayout.Collage]: {
        content: `max-desktop:contents ${WAITS_FOR_THE_REST}`,
        introduction: 'max-desktop:col-span-full',
        panel: 'min-h-0 max-desktop:grid max-desktop:grid-cols-[minmax(0,1fr)_auto] max-desktop:items-start max-desktop:gap-x-[11px] max-desktop:pb-[23px] desktop:grid desktop:min-h-0 desktop:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] desktop:items-center desktop:gap-8 desktop:pb-11 desktop:first:pt-[124px] low:pb-8 low:first:pt-28 narrow:first:pt-[148px]',
        title: 'max-desktop:wrap-normal max-desktop:[grid-area:2/1]',
        trail: 'max-desktop:col-span-full',
    },
    [OpeningLayout.Framed]: {
        content: `@container [--title-inset:0px] max-desktop:flex-none ${WAITS_FOR_THE_REST}`,
        panel: 'max-desktop:max-h-[calc(100svh-var(--panel-peek)-40px)] max-desktop:min-h-0 max-desktop:pb-[37px]',
    },
    [OpeningLayout.Plain]: {},
    [OpeningLayout.Split]: {
        actions:
            'max-desktop:order-2 max-desktop:mt-3.5 max-desktop:justify-center low:mt-3.5',
        content:
            'max-desktop:contents desktop:my-auto desktop:w-[calc(50vw-var(--spacing-gutter)-36px)] desktop:pb-8 upright:pb-0 low:pb-[clamp(6px,(100svh-580px)*0.33,20px)]',
        introduction: 'max-desktop:contents low:mt-2.5',
        panel: 'overflow-clip max-desktop:min-h-0 max-desktop:pb-[26px] desktop:justify-between desktop:pb-14 low:pb-6 low:first:pt-28 min-[1181px]:min-h-[min(100svh-var(--panel-peek),960px)]',
        text: 'max-desktop:mt-3 max-desktop:mb-4 short:mt-[9px] short:mb-3 low:text-balance',
    },
};

const FRAMED_PHOTO =
    'beside:grid beside:grid-cols-[minmax(0,1fr)_44vw] beside:items-center beside:gap-x-6 desktop:grid desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-center desktop:gap-x-[clamp(28px,4vw,72px)] desktop:pb-[106px] desktop:first:pt-[124px] low:first:pt-28 desktop:portrait:min-h-0 desktop:portrait:first:pt-[148px]';

const FRAMED_WITHOUT_PHOTO = 'desktop:block desktop:min-h-0 desktop:pb-[88px]';

const SHORT_FRAME: LayoutLook = {
    actions:
        'short:col-start-2 short:mt-3.5 short:flex-col short:content-start short:items-start',
    content: 'short:contents',
    introduction: 'short:contents',
    panel: 'short:grid short:grid-flow-row-dense short:grid-cols-[20svh_minmax(0,1fr)] short:content-start short:gap-x-3.5 smallest:grid-cols-[17svh_minmax(0,1fr)]',
    text: 'short:col-span-full short:mt-[9px]',
    title: 'short:col-span-full',
    trail: 'short:col-span-full',
};

const ACTIONS =
    'mt-4 smallest:mt-3 smallest:gap-x-[11px] desktop:mt-6 smallest:[&_[data-slot=page-action]]:h-11 smallest:[&_[data-slot=page-action]]:px-4 smallest:[&_[data-slot=page-action]]:text-[16px]';

export interface PageOpeningProps {
    readonly actions?: readonly PageAction[];
    readonly after?: (firstBeat: number) => ReactNode;
    readonly bottom?: ReactNode;
    readonly className?: string | undefined;
    readonly introduction?: readonly ReactNode[];
    readonly layout: OpeningLayout;
    readonly photo?: ReactNode;
    readonly photoCover?: ReactNode;
    readonly picture?: ReactNode;
    readonly text?: string;
    readonly title: string;
    readonly tone?: PanelTone;
    readonly trail?: readonly TrailLink[] | undefined;
}

function openingBeats({
    hasActions,
    hasText,
    hasTrail,
    introductions,
}: {
    readonly hasActions: boolean;
    readonly hasText: boolean;
    readonly hasTrail: boolean;
    readonly introductions: number;
}) {
    const rises = (count: number) =>
        Array.from({ length: count }, () => EntranceEffect.Rise);
    const beats = beatsOf([
        ...rises(Number(hasTrail)),
        EntranceEffect.Title,
        ...rises(Number(hasText) + introductions + Number(hasActions) + 1),
    ]);
    const next = () => beats.shift() ?? 0;

    return {
        trail: hasTrail ? next() : 0,
        title: next(),
        text: hasText ? next() : 0,
        introduction: rises(introductions).map(next),
        actions: hasActions ? next() : 0,
        after: next(),
    };
}

function SplitActions({
    actions,
}: {
    readonly actions: readonly PageAction[];
}) {
    return actions.map((action) => (
        <span className="contents" key={action.title}>
            <ActionButton
                className="max-desktop:hidden low:h-12 low:px-6 low:text-[17px]"
                link={action}
            />
            <ArrowLink className="desktop:hidden" link={action} />
        </span>
    ));
}

export function PageOpening({
    actions = [],
    after,
    bottom,
    className,
    introduction = [],
    layout,
    photo,
    photoCover,
    picture,
    text,
    title,
    tone = PanelTone.Sand,
    trail = [],
}: PageOpeningProps) {
    const isFramed = layout === OpeningLayout.Framed;
    const isSplit = layout === OpeningLayout.Split;
    const hasActions = actions.length > 0;
    const hasFrame = isFramed && Boolean(photo);
    const look = LOOKS[layout];
    const short: LayoutLook = isFramed && hasActions ? SHORT_FRAME : {};
    const beats = openingBeats({
        hasActions,
        hasText: Boolean(text),
        hasTrail: trail.length > 0,
        introductions: introduction.length,
    });

    return (
        <Panel
            className={cn(
                'flex flex-col',
                look.panel,
                isFramed && (hasFrame ? FRAMED_PHOTO : FRAMED_WITHOUT_PHOTO),
                short.panel,
                className,
            )}
            isTall
            tone={tone}
        >
            <div
                className={cn(look.content, short.content)}
                data-slot="opening-content"
            >
                <Trail
                    beat={beats.trail}
                    className={cn(look.trail, short.trail)}
                    links={trail}
                />
                <PageTitle
                    beat={beats.title}
                    className={cn(look.title, short.title)}
                    title={title}
                />
                <div
                    className={cn(
                        'mt-3 desktop:mt-6 smallest:mt-[9px]',
                        look.introduction,
                        short.introduction,
                    )}
                    data-slot="opening-introduction"
                >
                    {text && (
                        <Enter
                            beat={beats.text}
                            className={cn(
                                'max-w-[34em] text-pretty desktop:text-[20px] smallest:leading-[1.35]',
                                look.text,
                                short.text,
                            )}
                            data-slot="opening-text"
                            effect={EntranceEffect.Rise}
                            render={<p />}
                        >
                            {unbroken(text)}
                        </Enter>
                    )}
                    {introduction.map((part, place) => (
                        <Enter
                            beat={beats.introduction[place]}
                            className={short.title}
                            effect={EntranceEffect.Rise}
                            key={place}
                        >
                            {part}
                        </Enter>
                    ))}
                    {hasActions && (
                        <Enter
                            beat={beats.actions}
                            className={cn(
                                ACTIONS_ROW,
                                ACTIONS,
                                look.actions,
                                short.actions,
                            )}
                            effect={EntranceEffect.Rise}
                            render={
                                isSplit ? (
                                    <div />
                                ) : (
                                    <PageActions actions={actions} />
                                )
                            }
                        >
                            {isSplit && <SplitActions actions={actions} />}
                        </Enter>
                    )}
                </div>
                {after?.(beats.after)}
            </div>
            {hasFrame && (
                <div
                    className={cn(
                        'relative mt-4 aspect-square min-h-0 flex-[0_1_calc(100vw-2*var(--spacing-gutter))] self-start desktop:mt-0 desktop:w-[min(100svh-260px,47vw,640px)] beside:mt-0 beside:self-center low:w-[min(100svh-248px,47vw,640px)]',
                        hasActions &&
                            'max-desktop:basis-[66vw] short:col-start-1 short:mt-3.5 short:w-full',
                    )}
                    data-slot="opening-photo"
                >
                    <div className="absolute inset-0 overflow-clip rounded-[24px] desktop:rounded-[44px]">
                        {photo}
                        {photoCover}
                    </div>
                </div>
            )}
            {picture}
            <span data-opening-end="" hidden />
            {isSplit && bottom ? (
                <div className="max-desktop:order-1">{bottom}</div>
            ) : (
                bottom
            )}
        </Panel>
    );
}

export function PhotoCollage({
    photos,
}: {
    readonly photos: readonly ReactNode[];
}) {
    const [first, ...others] = photos;

    return (
        first !== undefined && (
            <Enter
                beat={0}
                className={cn(
                    'max-desktop:w-[clamp(84px,26vw,105px)] max-desktop:[grid-area:2/2] desktop:grid desktop:w-full desktop:max-w-[calc((100svh-240px)*1.52)] desktop:grid-cols-[calc((200%-14px)/3)_minmax(0,1fr)] desktop:gap-3.5 desktop:justify-self-end short:w-[clamp(80px,27vw,110px)]',
                    others.length === 0 &&
                        'desktop:max-w-[calc(100svh-240px)] desktop:grid-cols-[minmax(0,1fr)]',
                )}
                effect={EntranceEffect.Drawing}
            >
                <PhotoOpens className="relative block aspect-square overflow-clip [--photo-corner:var(--radius-corner-24-28)] desktop:row-span-2 desktop:[--photo-corner:44px]">
                    {first}
                </PhotoOpens>
                {others.map((photo, place) => (
                    <PhotoOpens
                        className={cn(
                            'relative block min-h-0 overflow-clip [--photo-corner:var(--radius-corner-24-28)] max-desktop:hidden',
                            others.length === 1 && 'row-span-2',
                        )}
                        key={place}
                        order={place + 1}
                    >
                        {photo}
                    </PhotoOpens>
                ))}
            </Enter>
        )
    );
}
