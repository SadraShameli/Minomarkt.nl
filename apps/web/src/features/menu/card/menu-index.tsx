'use client';

import { useRef } from 'react';

import { Icon, IconName } from '~/components/icons';
import type { MotionStyle } from '~/components/motion/timing';
import {
    Sheet,
    SheetBody,
    SheetClose,
    SheetContent,
    SheetHeader,
    SheetTitle,
} from '~/components/ui/sheet';
import { unbroken } from '~/lib/unbroken';

import type { CardCategory } from './card-data';
import { isPlainClick } from './menu-guide';

interface MenuIndexProps {
    readonly categories: readonly CardCategory[];
    readonly isOpen: boolean;
    readonly onChoose: (anchor: string) => void;
    readonly onOpenChange: (isOpen: boolean) => void;
}

const FIRST_NAME_MS = 100;
const NEXT_NAME_MS = 20;

function countWord(count: number, isDrinks: boolean): string {
    const [one, several] = isDrinks
        ? ['drank', 'dranken']
        : ['gerecht', 'gerechten'];
    return count === 1 ? one : several;
}

export function MenuIndex({
    categories,
    isOpen,
    onChoose,
    onOpenChange,
}: MenuIndexProps) {
    const title = useRef<HTMLHeadingElement>(null);
    const chosen = useRef<string | null>(null);

    return (
        <Sheet
            onOpenChange={onOpenChange}
            onOpenChangeComplete={(isNowOpen) => {
                const anchor = chosen.current;
                chosen.current = null;
                if (!isNowOpen && anchor !== null) {
                    onChoose(anchor);
                }
            }}
            open={isOpen}
        >
            <SheetContent
                initialFocus={title}
                showCloseButton={false}
                side="top"
            >
                <SheetHeader className="min-h-0 flex-row items-center justify-between px-5 pt-4 pb-space-11-12 desktop:min-h-0 desktop:px-10 desktop:pt-9 desktop:pb-space-11-12">
                    <SheetTitle
                        className="text-[24px] outline-none desktop:text-[40px]"
                        ref={title}
                        tabIndex={-1}
                    >
                        Hele kaart
                    </SheetTitle>
                    <SheetClose
                        aria-label="Sluiten"
                        className="grid size-size-44-48 flex-none place-items-center rounded-full bg-primary-300 transition-colors hover:bg-primary-400 focus-visible:rounded-full"
                    >
                        <Icon
                            className="size-size-20-22"
                            name={IconName.Close}
                        />
                    </SheetClose>
                </SheetHeader>
                <SheetBody className="px-5 pb-5 desktop:px-10 desktop:pb-10">
                    <ul
                        className="grid grid-flow-col grid-rows-[repeat(round(up,calc(var(--categories)/2),1),auto)] justify-between gap-x-[clamp(6px,3vw,12px)] desktop:grid-rows-[repeat(round(up,calc(var(--categories)/3),1),auto)] desktop:gap-x-8"
                        style={
                            {
                                '--categories': String(categories.length),
                            } as MotionStyle
                        }
                    >
                        {categories.map(
                            ({ anchor, dishes, id, isDrinks, name }, index) => (
                                <li
                                    className="transition-[opacity,translate] delay-(--name-wait) duration-500 ease-soft motion-reduce:transition-none starting:translate-y-[22px] starting:opacity-0"
                                    key={id}
                                    style={
                                        {
                                            '--name-wait': `${FIRST_NAME_MS + index * NEXT_NAME_MS}ms`,
                                        } as MotionStyle
                                    }
                                >
                                    <a
                                        className="flex w-fit items-baseline py-[11px] text-[length:clamp(14px,3.7vw,16px)] leading-line-20 font-extrabold tracking-[-0.01em] whitespace-nowrap desktop:text-[length:clamp(20px,2.7vw,27px)] desktop:leading-[1.1] desktop:tracking-[-0.02em]"
                                        href={`#${anchor}`}
                                        onClick={(event) => {
                                            if (isPlainClick(event)) {
                                                event.preventDefault();
                                                chosen.current = anchor;
                                                onOpenChange(false);
                                            }
                                        }}
                                    >
                                        <span className="link-line link-line-strong">
                                            {unbroken(name)}
                                        </span>{' '}
                                        <span className="ml-[5px] text-[14px] font-semibold tracking-normal tabular-nums desktop:ml-2.5 desktop:text-[16px]">
                                            {dishes.length}
                                            <span className="sr-only">
                                                {' '}
                                                {countWord(
                                                    dishes.length,
                                                    isDrinks,
                                                )}
                                            </span>
                                        </span>
                                    </a>
                                </li>
                            ),
                        )}
                    </ul>
                </SheetBody>
            </SheetContent>
        </Sheet>
    );
}
