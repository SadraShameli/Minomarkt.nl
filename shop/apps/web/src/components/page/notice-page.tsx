'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { Groceries } from '~/components/drawings/groceries';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Phone } from '~/components/drawings/phone';
import { Pizza } from '~/components/drawings/pizza';
import { useChosenPages } from '~/components/frame/chosen-pages';
import { Icon, IconName } from '~/components/icons';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { cn } from '~/lib/utils';

import { Panel, Panels, PanelTone } from './panels';
import { Trail, type TrailLink } from './trail';

const LINKS = [
    {
        movement: MovementName.CutPizza,
        page: 'menu',
        Picture: Pizza,
        title: 'Menu',
    },
    {
        movement: MovementName.Groceries,
        page: 'shop',
        Picture: Groceries,
        title: 'Onze winkel',
    },
    {
        movement: MovementName.Phone,
        page: 'contact',
        Picture: Phone,
        title: 'Contact',
    },
] as const;

const TRAIL = [
    'short:mb-0 desktop:absolute desktop:top-[148px] desktop:left-gutter desktop:mb-0 desktop:max-w-[32%]',
    'desktop:[&_[data-slot=breadcrumb-list]]:flex-nowrap desktop:[&_[data-slot=breadcrumb-item]]:max-w-full desktop:[&_[data-slot=breadcrumb-item]]:flex-none desktop:[&_[data-slot=breadcrumb-item]:last-child]:min-w-0 desktop:[&_[data-slot=breadcrumb-item]:last-child]:flex-initial',
    'desktop:[&_[data-slot=breadcrumb-page]]:block desktop:[&_[data-slot=breadcrumb-page]]:truncate desktop:[&_[data-slot=breadcrumb-page]]:leading-8',
].join(' ');

const HEADING =
    'text-[clamp(32px,8.9vw,47px)] leading-[0.88] font-extrabold tracking-[-0.03em] text-balance large-text:text-[min(32px,14vw)] desktop:text-[clamp(40px,5vw,72px)]';

const LINK = [
    'group/notice-link flex h-full min-h-19 items-center gap-4 rounded-[23px] bg-primary-100 px-4 py-[11px] transition-colors hover:bg-primary-200',
    'desktop:min-h-34 desktop:gap-6 desktop:rounded-[32px] desktop:px-7 desktop:py-5 narrow:flex-col narrow:items-start narrow:gap-3.5',
].join(' ');

function OtherPages({ enters }: { readonly enters: boolean }) {
    const pages = useChosenPages();

    return (
        <Panel className="pt-[calc(var(--spacing-panel)+var(--radius-panel)+var(--sign-overhang))]">
            {enters ? (
                <SplitTitle className={HEADING}>Verder op de site</SplitTitle>
            ) : (
                <h2 className={HEADING}>Verder op de site</h2>
            )}
            <ul className="mt-5 grid gap-[9px] desktop:mt-8 desktop:grid-cols-3 desktop:gap-5">
                {LINKS.map(({ movement, page, Picture, title }) => {
                    const url = pages[page];
                    if (url === null) {
                        return null;
                    }
                    const link = (
                        <Link className={LINK} href={url}>
                            <MovingDrawing
                                className="h-13 w-13 flex-none desktop:h-22 desktop:w-23"
                                movement={movement}
                            >
                                <Picture className="size-full" />
                            </MovingDrawing>
                            <span className="flex items-center gap-space-10 text-[21px] leading-[1.05] font-extrabold tracking-[-0.02em] desktop:text-[28px]">
                                {title}
                                <Icon
                                    className="size-[0.8em] flex-none transition-[translate] duration-450 ease-soft motion-safe:group-hover/notice-link:translate-x-[0.25em]"
                                    name={IconName.Arrow}
                                />
                            </span>
                        </Link>
                    );

                    return enters ? (
                        <Enter
                            data-drawing-area=""
                            effect={EntranceEffect.Card}
                            key={page}
                            render={<li />}
                        >
                            {link}
                        </Enter>
                    ) : (
                        <li data-drawing-area="" key={page}>
                            {link}
                        </li>
                    );
                })}
            </ul>
        </Panel>
    );
}

export interface NoticePageProps {
    readonly children: ReactNode;
    readonly className?: string;
    readonly isAnswer?: boolean;
    readonly trail: readonly TrailLink[];
}

export function NoticePage({
    children,
    className,
    isAnswer = false,
    trail,
}: NoticePageProps) {
    return (
        <Panels
            className={cn(
                '[--sign-overhang:36px] desktop:[--sign-overhang:54px] low:[--sign-overhang:40px]',
                className,
            )}
        >
            <Panel
                className="flow-root pb-0 desktop:first:pt-[104px]"
                tone={PanelTone.Sand}
            >
                <Trail
                    className={TRAIL}
                    links={trail}
                    {...(isAnswer ? {} : { beat: 0 })}
                />
                {children}
            </Panel>
            <OtherPages enters={!isAnswer} />
        </Panels>
    );
}
