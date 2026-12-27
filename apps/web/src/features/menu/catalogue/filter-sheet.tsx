'use client';

import { Check, ChevronDown, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useDeferredValue, useId, useRef, useState } from 'react';

import { ListStep, useList, WAITING_FADE } from '~/components/page/list';
import { GlidingNumber } from '~/components/page/waiting';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import { FieldLegend, FieldSet } from '~/components/ui/field';
import { Label } from '~/components/ui/label';
import {
    Sheet,
    SheetBody,
    SheetContent,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from '~/components/ui/sheet';
import { cn } from '~/lib/utils';

import { showListStart, useCatalogueWish } from './catalogue-wish';
import type { CatalogueFilter, FilterOption } from './filter-dishes';
import { chosenIn, pressOption, TILE, TILES } from './filter-parts';
import { EVERYTHING, type Selection } from './selection';

export interface FilterSheetProps {
    readonly count: string;
    readonly filters: readonly CatalogueFilter[];
    readonly isOpen: boolean;
}

interface FilterGroupProps {
    readonly filter: CatalogueFilter;
    readonly onPress: (address: string) => void;
    readonly wished: Selection;
}

const COVERS_TILE =
    'absolute inset-0 my-0 size-full cursor-pointer rounded-[inherit] opacity-0 after:hidden';
const SIGN =
    'col-start-1 row-start-1 size-size-18-20 transition-[opacity,scale] duration-250 ease-soft [stroke-width:2.8] motion-reduce:transition-none';

function OptionTile({
    isChecked,
    onPress,
    option,
}: {
    readonly isChecked: boolean;
    readonly onPress: () => void;
    readonly option: FilterOption;
}) {
    return (
        <Label className={TILE}>
            <span aria-hidden className="grid flex-none">
                <Plus
                    className={cn(
                        SIGN,
                        'group-has-data-checked/option:scale-40 group-has-data-checked/option:opacity-0',
                    )}
                />
                <Check
                    className={cn(
                        SIGN,
                        'scale-40 opacity-0 group-has-data-checked/option:scale-100 group-has-data-checked/option:opacity-100',
                    )}
                />
            </span>
            <span className="min-w-0 wrap-break-word">{option.name}</span>
            <Checkbox
                checked={isChecked}
                className={COVERS_TILE}
                onCheckedChange={onPress}
            />
        </Label>
    );
}

function FilterGroup({ filter, onPress, wished }: FilterGroupProps) {
    const t = useTranslations('menu.catalogue');
    const { label, options, parameter } = filter;
    const [isOpen, setIsOpen] = useState(false);
    const id = useId();
    const chosen = chosenIn(wished, parameter);
    const isFolding = options.some(({ isFolded }) => isFolded);
    const shown = options.filter(
        ({ address, isFolded }) =>
            isOpen || !isFolded || chosen.includes(address),
    );

    return (
        <FieldSet className="gap-0">
            <FieldLegend className="data-[variant=legend]:mb-[11px] data-[variant=legend]:text-[21px] data-[variant=legend]:leading-[1.1] data-[variant=legend]:tracking-[-0.02em] desktop:data-[variant=legend]:mb-space-12-14 desktop:data-[variant=legend]:text-23-26">
                {label}
            </FieldLegend>
            <div className={TILES} id={id}>
                {shown.map((option) => (
                    <OptionTile
                        isChecked={chosen.includes(option.address)}
                        key={option.address}
                        onPress={() => onPress(option.address)}
                        option={option}
                    />
                ))}
            </div>
            {isFolding && (
                <Button
                    aria-controls={id}
                    aria-expanded={isOpen}
                    className="group/more mt-2 min-h-size-44-48 w-fit gap-2"
                    onClick={() => setIsOpen(!isOpen)}
                    size="none"
                    variant="plain"
                >
                    <span className="link-line">
                        {isOpen
                            ? t('fewerIngredients')
                            : t('allIngredients', { count: options.length })}
                    </span>
                    <ChevronDown className="size-size-16-18 [stroke-width:2.8] transition-[rotate] duration-300 ease-soft group-aria-expanded/more:rotate-180 motion-reduce:transition-none" />
                </Button>
            )}
        </FieldSet>
    );
}

export function FilterSheet({ count, filters, isOpen }: FilterSheetProps) {
    const t = useTranslations('menu.catalogue');
    const common = useTranslations('common');
    const { choose, setFilterOpen, wished } = useCatalogueWish();
    const { isWaiting } = useList();
    const isMounted = useDeferredValue(true, false);
    const title = useRef<HTMLHeadingElement>(null);
    const hasChanged = useRef(false);

    const change = (next: Selection): void => {
        choose(next, hasChanged.current ? ListStep.Same : ListStep.New);
        hasChanged.current = true;
    };

    return (
        <Sheet
            onOpenChange={setFilterOpen}
            onOpenChangeComplete={(isShown) => {
                if (!isShown && hasChanged.current) {
                    showListStart(false);
                }
                hasChanged.current = false;
            }}
            open={isMounted && isOpen}
        >
            <SheetContent initialFocus={title}>
                <SheetHeader>
                    <SheetTitle
                        className="outline-none"
                        ref={title}
                        tabIndex={-1}
                    >
                        {t('filters')}
                    </SheetTitle>
                </SheetHeader>
                <SheetBody>
                    <div className="mt-4 grid grid-cols-1 gap-[23px] desktop:mt-space-23-28 desktop:gap-space-30-36">
                        {filters.map((filter) => (
                            <FilterGroup
                                filter={filter}
                                key={filter.parameter}
                                onPress={(address) => {
                                    change(
                                        pressOption(
                                            wished,
                                            filter.parameter,
                                            address,
                                        ),
                                    );
                                }}
                                wished={wished}
                            />
                        ))}
                    </div>
                </SheetBody>
                <SheetFooter>
                    <Button
                        className="min-h-size-44-48 px-space-11-12 max-[380px]:px-1"
                        onClick={() => change(EVERYTHING)}
                        size="none"
                        variant="plain"
                    >
                        <span className="link-line">
                            {common('clearFilters')}
                        </span>
                    </Button>
                    <Button
                        className="flex-1 max-[380px]:min-w-0 max-[380px]:px-[9px] max-[380px]:text-[15px] large-text:flex-none"
                        onClick={() => setFilterOpen(false)}
                        variant="dark"
                    >
                        <span aria-busy={isWaiting} className={WAITING_FADE}>
                            <GlidingNumber>{count}</GlidingNumber>
                        </span>
                    </Button>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
