import { Combobox } from '@medusajs/dashboard/components';
import { Trash } from '@medusajs/icons';
import { IconButton, Input, Text } from '@medusajs/ui';
import type { ChoiceAnswers } from '@minomarkt/shared/shapes/choices';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { readFromShop } from '~/admin/components/access/read-shop';
import { ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { ORDER_KEYS } from '~/admin/lib/orders/use-order';
import { OrderMenu } from '~/workflows/staff-orders/shapes';

import { Choices } from './choices.tsx';
import {
    canBeOrdered,
    draftDish,
    type DraftLine,
    draftPackage,
} from './draft.ts';

export function useMenu() {
    return useQuery({
        queryFn: () => readFromShop(ORDER_ADDRESSES.menu, OrderMenu),
        queryKey: ORDER_KEYS.menu,
        refetchOnWindowFocus: false,
    });
}

interface DishesProps {
    readonly allergenIdsToAvoid: readonly string[];
    readonly lines: readonly DraftLine[];
    readonly menu: OrderMenu;
    readonly onChange: (lines: DraftLine[]) => void;
}

interface LineFrameProps {
    readonly children?: ReactNode;
    readonly fewest?: number;
    readonly name: string;
    readonly onPieces: (pieces: number) => void;
    readonly onRemove?: () => void;
    readonly pieces: number;
}

export function LineFrame({
    children,
    fewest = 1,
    name,
    onPieces,
    onRemove,
    pieces,
}: LineFrameProps) {
    const { t } = useTranslation('orders');
    return (
        <li className="flex flex-col gap-y-3 border-b pb-4">
            <div className="flex items-center gap-x-3">
                <Input
                    aria-label={t('entry.pieces', { name })}
                    className="w-20"
                    min={fewest}
                    onChange={({ target }) => {
                        const wanted = target.valueAsNumber;
                        if (Number.isInteger(wanted) && wanted >= fewest) {
                            onPieces(wanted);
                        }
                    }}
                    size="small"
                    type="number"
                    value={pieces}
                />
                <Text className="flex-1" size="small" weight="plus">
                    {name}
                </Text>
                {onRemove !== undefined && (
                    <IconButton
                        aria-label={t('entry.remove', { name })}
                        onClick={onRemove}
                        size="small"
                        type="button"
                        variant="transparent"
                    >
                        <Trash />
                    </IconButton>
                )}
            </div>
            {children}
        </li>
    );
}

function LineContent({
    allergenIdsToAvoid,
    line,
    menu,
    onChange,
}: Pick<DishesProps, 'allergenIdsToAvoid' | 'menu'> & {
    readonly line: DraftLine;
    readonly onChange: (line: DraftLine) => void;
}) {
    const { t } = useTranslation('orders');
    const choicesOf = (
        dishId: string,
        answers: ChoiceAnswers,
        onAnswers: (answers: ChoiceAnswers) => void,
    ) => {
        const dish = menu.dishes.find(({ id }) => id === dishId);
        return dish === undefined ? (
            <Text role="alert" size="small">
                {t('entry.dishGone')}
            </Text>
        ) : (
            <Choices
                allergenIdsToAvoid={allergenIdsToAvoid}
                answers={answers}
                dish={dish}
                onChange={onAnswers}
            />
        );
    };
    if (line.kind === 'dish') {
        return choicesOf(line.dishId, line.choices, (choices) =>
            onChange({ ...line, choices }),
        );
    }
    const contents =
        menu.packages.find(({ id }) => id === line.packageId)?.items ?? [];
    return (
        <ul className="flex flex-col gap-y-3 pl-4">
            {contents.map(({ dishId, id, pieces }) => (
                <li className="flex flex-col gap-y-2" key={id}>
                    <Text size="small">
                        {pieces}×{' '}
                        {menu.dishes.find((dish) => dish.id === dishId)?.name ??
                            t('entry.dishGone')}
                    </Text>
                    {choicesOf(
                        dishId,
                        line.items.find(({ itemId }) => itemId === id)
                            ?.choices ?? [],
                        (choices) =>
                            onChange({
                                ...line,
                                items: line.items.map((item) =>
                                    item.itemId === id
                                        ? { ...item, choices }
                                        : item,
                                ),
                            }),
                    )}
                </li>
            ))}
        </ul>
    );
}

export function Dishes({
    allergenIdsToAvoid,
    lines,
    menu,
    onChange,
}: DishesProps) {
    const { t } = useTranslation('orders');
    const nameOf = (line: DraftLine): string =>
        (line.kind === 'dish'
            ? menu.dishes.find(({ id }) => id === line.dishId)?.name
            : menu.packages.find(({ id }) => id === line.packageId)?.name) ??
        t('entry.dishGone');
    const replace = (after: DraftLine) =>
        onChange(lines.map((line) => (line.key === after.key ? after : line)));

    function add(id: string | undefined): void {
        const dish = menu.dishes.find((one) => one.id === id);
        const found = menu.packages.find((one) => one.id === id);
        if (dish !== undefined) {
            onChange([...lines, draftDish(dish)]);
        } else if (found !== undefined) {
            onChange([...lines, draftPackage(found, menu)]);
        }
    }

    const optionOf = (id: string, name: string, isPossible: boolean) => ({
        disabled: !isPossible,
        label: isPossible ? name : `${name} · ${t('entry.dishOff')}`,
        value: id,
    });

    return (
        <div className="flex flex-col gap-y-4">
            {lines.length > 0 && (
                <ul className="flex flex-col gap-y-4">
                    {lines.map((line) => (
                        <LineFrame
                            key={line.key}
                            name={nameOf(line)}
                            onPieces={(pieces) => replace({ ...line, pieces })}
                            onRemove={() =>
                                onChange(
                                    lines.filter(({ key }) => key !== line.key),
                                )
                            }
                            pieces={line.pieces}
                        >
                            <LineContent
                                allergenIdsToAvoid={allergenIdsToAvoid}
                                line={line}
                                menu={menu}
                                onChange={replace}
                            />
                        </LineFrame>
                    ))}
                </ul>
            )}
            <Combobox
                aria-label={t('entry.add')}
                onChange={add}
                options={[
                    ...menu.dishes.map((dish) =>
                        optionOf(dish.id, dish.name, canBeOrdered(dish)),
                    ),
                    ...menu.packages.map(({ available, id, name }) =>
                        optionOf(id, name, available),
                    ),
                ]}
                placeholder={t('entry.add')}
                value=""
            />
        </div>
    );
}
