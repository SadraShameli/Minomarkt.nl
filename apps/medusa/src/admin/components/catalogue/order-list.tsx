import { ArrowDownMini, ArrowUpMini, Trash } from '@medusajs/icons';
import { IconButton, Input, Text } from '@medusajs/ui';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';

export function moveTo<Item>(
    items: readonly Item[],
    from: number,
    to: number,
): Item[] {
    const rest = items.filter((_, index) => index !== from);
    const place = Math.min(Math.max(to, 0), rest.length);
    return [
        ...rest.slice(0, place),
        ...items.slice(from, from + 1),
        ...rest.slice(place),
    ];
}

interface PlaceFieldProps {
    readonly name: string;
    readonly onPlace: (place: number) => void;
    readonly place: number;
}

function PlaceField({ name, onPlace, place }: PlaceFieldProps) {
    const [typed, setTyped] = useState<string | null>(null);
    const { t } = useTranslation('catalogue');

    function finish(): void {
        const wanted = Number(typed);
        if (typed !== null && Number.isSafeInteger(wanted) && wanted > 0) {
            onPlace(wanted);
        }
        setTyped(null);
    }

    return (
        <Input
            aria-label={t('order.place', { name })}
            className="w-12"
            inputMode="numeric"
            onBlur={finish}
            onChange={({ target }) => setTyped(target.value)}
            onKeyDown={(event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    finish();
                }
            }}
            size="small"
            value={typed ?? String(place)}
        />
    );
}

interface OrderListProps<Item> {
    readonly below?: (item: Item, index: number) => ReactNode;
    readonly children?: (item: Item, index: number) => ReactNode;
    readonly items: readonly Item[];
    readonly keyOf: (item: Item) => string;
    readonly label: string;
    readonly mayRemove?: boolean;
    readonly nameOf: (item: Item) => string;
    readonly onChange: (items: Item[]) => void;
}

export function OrderList<Item>({
    below,
    children,
    items,
    keyOf,
    label,
    mayRemove = false,
    nameOf,
    onChange,
}: OrderListProps<Item>) {
    const [moved, setMoved] = useState('');
    const { t } = useTranslation('catalogue');

    function move(from: number, to: number): void {
        const [item] = items.slice(from, from + 1);
        const next = moveTo(items, from, to);
        if (item !== undefined && from !== to) {
            onChange(next);
            setMoved(
                t('order.moved', {
                    name: nameOf(item),
                    place: next.indexOf(item) + 1,
                }),
            );
        }
    }

    return (
        <>
            <ol aria-label={label} className="flex flex-col gap-y-2">
                {items.map((item, index) => {
                    const name = nameOf(item);
                    return (
                        <li
                            className="flex flex-wrap items-center gap-2"
                            key={keyOf(item)}
                        >
                            <PlaceField
                                name={name}
                                onPlace={(place) => move(index, place - 1)}
                                place={index + 1}
                            />
                            <div className="min-w-28 flex-1">
                                {children?.(item, index) ?? (
                                    <Text size="small">{name}</Text>
                                )}
                            </div>
                            <div className="ml-auto flex">
                                <IconButton
                                    aria-label={t('order.up', { name })}
                                    disabled={index === 0}
                                    onClick={() => move(index, index - 1)}
                                    type="button"
                                    variant="transparent"
                                >
                                    <ArrowUpMini />
                                </IconButton>
                                <IconButton
                                    aria-label={t('order.down', { name })}
                                    disabled={index === items.length - 1}
                                    onClick={() => move(index, index + 1)}
                                    type="button"
                                    variant="transparent"
                                >
                                    <ArrowDownMini />
                                </IconButton>
                                {mayRemove && (
                                    <IconButton
                                        aria-label={t('order.remove', { name })}
                                        onClick={() =>
                                            onChange(
                                                items.filter(
                                                    (_, other) =>
                                                        other !== index,
                                                ),
                                            )
                                        }
                                        type="button"
                                        variant="transparent"
                                    >
                                        <Trash />
                                    </IconButton>
                                )}
                            </div>
                            {below?.(item, index)}
                        </li>
                    );
                })}
            </ol>
            <span className="sr-only" role="status">
                {moved}
            </span>
        </>
    );
}
