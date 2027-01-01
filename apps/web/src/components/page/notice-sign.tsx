'use client';

import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import {
    type ReactNode,
    type RefObject,
    useEffect,
    useId,
    useRef,
} from 'react';

import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { PageTitle } from './page-title';

const INVALID_FIELD = '[aria-invalid="true"]';

const FACE = [
    'pointer-events-auto grid min-h-[clamp(300px,48svh,440px)] grid-cols-[minmax(0,1fr)] content-center justify-items-center gap-3 rounded-[35px] border-(length:--sign-frame) border-primary-700 bg-white px-4 pt-[18px] pb-5 text-center shadow-[0_22px_34px] shadow-primary-950/28',
    'short:gap-2 short:pt-[11px] short:pb-3.5 smallest:min-h-0 smallest:gap-1.5 smallest:pt-[9px] smallest:pb-[11px]',
    'desktop:min-h-[clamp(260px,46svh,440px)] desktop:grid-cols-[auto_minmax(0,1fr)] desktop:items-center desktop:justify-items-stretch desktop:gap-[clamp(28px,4vw,56px)] desktop:rounded-[56px] desktop:px-14 desktop:py-9 desktop:text-start',
    'low:px-11 low:py-[22px] lowest:py-3',
].join(' ');

const DRAWING = [
    '[&_svg]:h-[clamp(58px,12svh,100px)] [&_svg]:w-[clamp(55px,20.6vw,89px)]',
    'short:[&_svg]:h-11 smallest:[&_svg]:h-[30px]',
    'desktop:[&_svg]:h-[clamp(100px,22svh,190px)] desktop:[&_svg]:w-[clamp(110px,14vw,190px)]',
].join(' ');

const TEXT =
    'mt-[9px] text-[16px] leading-[1.35] font-medium text-pretty short:mt-2 short:leading-[1.3] smallest:mt-1.5 smallest:text-[15px] smallest:leading-tight desktop:mt-4 desktop:text-[20px] desktop:leading-[1.4] low:mt-3 low:text-[18px]';

const BELOW_TEXT =
    'mt-4 short:mt-[11px] smallest:mt-2 desktop:mt-[26px] low:mt-[18px] max-desktop:[&>:is([data-slot=button],[data-slot=page-action])]:w-full short:[&>:is([data-slot=button],[data-slot=page-action])]:h-11';

export function NoticeActions({
    render,
    ...props
}: useRender.ComponentProps<'div'>) {
    return useRender({
        defaultTagName: 'div',
        props: mergeProps<'div'>(
            {
                className: `${BELOW_TEXT} flex flex-col items-center gap-x-space-21-26 gap-y-1.5 desktop:flex-row desktop:flex-wrap`,
            },
            props,
        ),
        render,
    });
}

export function NoticeForm({
    render,
    ...props
}: useRender.ComponentProps<'form'>) {
    return useRender({
        defaultTagName: 'form',
        props: mergeProps<'form'>(
            {
                className: `${BELOW_TEXT} grid gap-space-9-10 text-start smallest:[--field-height:44px] desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-start desktop:[&>[data-slot=button]]:mt-7 [&_[data-slot=field-error]]:whitespace-pre-line`,
            },
            props,
        ),
        render,
    });
}

export interface NoticeFace {
    readonly action: ReactNode;
    readonly drawing: ReactNode;
    readonly text: string;
    readonly title: string;
}

interface FaceProps extends NoticeFace {
    readonly isRefused?: boolean;
    readonly titleRef?: RefObject<HTMLHeadingElement | null>;
}

function Face({
    action,
    drawing,
    isRefused = false,
    text,
    title,
    titleRef,
}: FaceProps) {
    const textId = useId();

    return (
        <div className={FACE}>
            <div
                className={cn(DRAWING, isRefused && 'short:hidden')}
                aria-hidden
            >
                {drawing}
            </div>
            <div className="@container w-full [--title-inset:0px]">
                <PageTitle
                    aria-describedby={textId}
                    className="outline-none"
                    ref={titleRef}
                    tabIndex={-1}
                    title={title}
                />
                <p className={TEXT} id={textId}>
                    {unbroken(text)}
                </p>
                {action}
            </div>
        </div>
    );
}

export interface NoticeSignProps {
    readonly face: NoticeFace;
    readonly isAnswer?: boolean;
    readonly refusals?: number;
}

export function NoticeSign({
    face,
    isAnswer = false,
    refusals = 0,
}: NoticeSignProps) {
    const faces = useRef<HTMLDivElement>(null);
    const title = useRef<HTMLHeadingElement>(null);
    const isRefused = refusals > 0;

    useEffect(() => {
        if (isAnswer) {
            title.current?.focus();
        }
    }, [face.title, isAnswer]);

    useEffect(() => {
        const element = faces.current;
        if (refusals === 0 || !element) {
            return;
        }
        const field = element.querySelector<HTMLElement>(INVALID_FIELD);
        (field ?? title.current)?.focus();
    }, [refusals]);

    return (
        <div
            className="pointer-events-none relative -mx-2 -mb-(--sign-overhang) [--sign-frame:9px] desktop:mx-auto desktop:max-w-[900px] desktop:[--sign-frame:14px]"
            data-slot="notice-sign"
        >
            <svg
                aria-hidden
                className="mx-auto -mb-2 block h-[clamp(26px,5svh,48px)] w-[62%] overflow-visible desktop:h-[94px] smallest:h-3.5 narrow:w-2/5"
                preserveAspectRatio="none"
                viewBox="0 0 400 100"
            >
                <path
                    className="fill-none stroke-primary-950"
                    d="M6 100 200 6l194 94"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="7"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>
            <span
                aria-hidden
                className="absolute start-[calc(50%-9px)] -top-1 size-4 rounded-pill bg-primary-700 desktop:start-[calc(50%-12px)] desktop:size-6"
            />
            <div className="grid" ref={faces}>
                <Face
                    {...face}
                    isRefused={isRefused}
                    key={face.title}
                    titleRef={title}
                />
            </div>
        </div>
    );
}
