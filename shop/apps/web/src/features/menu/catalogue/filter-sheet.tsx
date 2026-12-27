'use client';

import { useId, useRef, useState } from 'react';

import { Icon, IconName } from '~/components/icons';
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
}

interface FilterGroupProps {
    readonly filter: CatalogueFilter;
    readonly onPress: (address: string) => void;
    readonly wished: Selection;
}

const COVERS_TILE =
    'absolute inset-0 my-0 size-full cursor-pointer rounded-[inherit] opacity-0 after:hidden';
const SIGN =
    'col-start-1 row-start-1 size-size-20 transition-[opacity,scale] duration-250 ease-soft [stroke-width:2.8] motion-reduce:transition-none';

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
                <Icon
                    className={cn(
                        SIGN,
                        'group-has-data-checked/option:scale-40 group-has-data-checked/option:opacity-0',
                    )}
                    name={IconName.Plus}
                />
                <Icon
                    className={cn(
                        SIGN,
                        'scale-40 opacity-0 group-has-data-checked/option:scale-100 group-has-data-checked/option:opacity-100',
                    )}
                    name={IconName.Check}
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
            <FieldLegend className="data-[variant=legend]:mb-[11px] data-[variant=legend]:text-[21px] data-[variant=legend]:leading-[1.1] data-[variant=legend]:tracking-[-0.02em] desktop:data-[variant=legend]:mb-space-14 desktop:data-[variant=legend]:text-26">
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
                <button
                    aria-controls={id}
                    aria-expanded={isOpen}
                    className="group/more mt-2 inline-flex min-h-size-48 w-fit items-center gap-2 font-bold"
                    onClick={() => setIsOpen(!isOpen)}
                    type="button"
                >
                    <span className="link-line">
                        {isOpen
                            ? 'Toon minder ingrediënten'
                            : `Toon alle ${options.length} ingrediënten`}
                    </span>
                    <Icon
                        className="size-size-18 [stroke-width:2.8] transition-[rotate] duration-300 ease-soft group-aria-expanded/more:rotate-180 motion-reduce:transition-none"
                        name={IconName.Chevron}
                    />
                </button>
            )}
        </FieldSet>
    );
}

export function FilterSheet({ count, filters }: FilterSheetProps) {
    const { choose, isFilterOpen, setFilterOpen, wished } = useCatalogueWish();
    const { isWaiting, problem } = useList();
    const title = useRef<HTMLHeadingElement>(null);
    const hasChanged = useRef(false);

    const change = (next: Selection): void => {
        choose(next, hasChanged.current ? ListStep.Same : ListStep.New);
        hasChanged.current = true;
    };

    return (
        <Sheet
            onOpenChange={setFilterOpen}
            onOpenChangeComplete={(isOpen) => {
                if (!isOpen && hasChanged.current) {
                    showListStart(false);
                }
                hasChanged.current = false;
            }}
            open={isFilterOpen}
        >
            <SheetContent initialFocus={title}>
                <SheetHeader>
                    <SheetTitle
                        className="outline-none"
                        ref={title}
                        tabIndex={-1}
                    >
                        Filters
                    </SheetTitle>
                </SheetHeader>
                <SheetBody>
                    <div className="mt-4 grid grid-cols-1 gap-[23px] desktop:mt-space-28 desktop:gap-space-36">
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
                    {problem !== null && (
                        <p
                            className="mt-space-20 font-bold text-primary-800"
                            role="alert"
                        >
                            {problem}
                        </p>
                    )}
                </SheetBody>
                <SheetFooter>
                    <button
                        className="flex min-h-size-48 flex-none items-center px-space-12 font-bold max-[380px]:px-1 large-text:justify-center"
                        onClick={() => change(EVERYTHING)}
                        type="button"
                    >
                        <span className="link-line">Wis filters</span>
                    </button>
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
