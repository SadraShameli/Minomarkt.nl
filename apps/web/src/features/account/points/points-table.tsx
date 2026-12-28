import { PointsKind } from '@minomarkt/shared/values/order';
import {
    ArrowLeft,
    Calendar,
    CircleStar,
    Clock,
    type LucideIcon,
    ShoppingCart,
} from 'lucide-react';

import { BareInfo } from '~/components/icons';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import {
    Table,
    TableBody,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
} from '~/components/ui/table';
import { orderAddress } from '~/features/account/frame/sections';
import { Link } from '~/lib/i18n/navigation';
import { cn } from '~/lib/utils';

import type { ShownPoints } from './shown-points';

type Entry = ShownPoints['entries'][number];

const ICONS: Readonly<Record<PointsKind, LucideIcon>> = {
    [PointsKind.Earned]: CircleStar,
    [PointsKind.Expired]: Calendar,
    [PointsKind.Manual]: BareInfo,
    [PointsKind.Redeemed]: ShoppingCart,
    [PointsKind.Restored]: ArrowLeft,
    [PointsKind.Reversed]: ArrowLeft,
};

const CELL =
    'h-auto! w-auto! p-0! leading-[1.4] whitespace-normal desktop:border-b-2 desktop:border-primary-200 desktop:py-[18px]! desktop:leading-[1.45]';

const ROW =
    'max-desktop:grid max-desktop:grid-cols-[minmax(0,1fr)_auto] max-desktop:gap-x-[11px] max-desktop:border-b-2 max-desktop:border-primary-200 max-desktop:py-3.5 large-text:py-3.5';

const HEAD = 'text-16-17! desktop:pt-4! desktop:pb-3.5!';

const Width = {
    Amount: 'text-end desktop:w-[14%]! narrow:w-[12%]!',
    Order: 'desktop:w-1/5!',
    What: 'desktop:w-[26%]! narrow:w-[29%]!',
} as const;

const NUMBER =
    'text-[20px] leading-[1.2] font-extrabold tracking-[-0.01em] desktop:text-[26px] desktop:leading-[1.2]';

export interface TableTexts {
    readonly balance: string;
    readonly date: string;
    readonly order: string;
    readonly points: string;
    readonly value: string;
    readonly what: string;
}

type PointsTableProps = Pick<ShownPoints, 'balance' | 'entries' | 'worth'> & {
    readonly texts: TableTexts;
};

function PointsRow({
    entry: { at, kind, order, points, title, value },
}: {
    readonly entry: Entry;
}) {
    const Icon = kind === null ? Clock : ICONS[kind];

    return (
        <TableRow className={ROW} role="row">
            <TableHead
                className={cn(
                    CELL,
                    'text-[18px] leading-[1.3] font-extrabold tracking-[-0.01em] max-desktop:[grid-area:1/1] desktop:text-[22px] desktop:leading-[1.15] narrow:text-[19px]',
                )}
                role="rowheader"
                scope="row"
            >
                <span className="flex items-center gap-space-16-20 narrow:gap-2.5">
                    <span
                        aria-hidden
                        className={cn(
                            'hidden size-11 flex-none place-items-center rounded-pill desktop:grid narrow:size-9 [&_svg]:size-size-20-22',
                            kind === null
                                ? 'bg-primary-950 text-white'
                                : 'bg-white',
                        )}
                    >
                        <Icon
                            className={cn(
                                Icon === ArrowLeft && 'rtl:-scale-x-100',
                            )}
                        />
                    </span>
                    {title}
                </span>
            </TableHead>
            <TableCell
                className={cn(CELL, 'max-desktop:[grid-area:2/1]')}
                role="cell"
            >
                {at}
            </TableCell>
            <TableCell
                className={cn(CELL, 'max-desktop:[grid-area:3/1]')}
                role="cell"
            >
                {order !== null && (
                    <Link
                        className="-my-3 inline-block py-3 font-bold focus-visible:-outline-offset-3 desktop:-my-[9px] desktop:py-[9px]"
                        href={orderAddress(order.number)}
                    >
                        <span className="link-line">
                            {order.text}
                        </span>
                    </Link>
                )}
            </TableCell>
            <TableCell
                className={cn(CELL, 'text-end max-desktop:[grid-area:2/2]')}
                role="cell"
            >
                {value}
            </TableCell>
            <TableCell
                className={cn(
                    CELL,
                    NUMBER,
                    'text-end max-desktop:[grid-area:1/2]',
                )}
                role="cell"
            >
                {points}
            </TableCell>
        </TableRow>
    );
}

export function PointsTable({
    balance,
    entries,
    texts,
    worth,
}: PointsTableProps) {
    return (
        <Enter
            className="grid min-h-(--list-lowest) grid-cols-[minmax(0,1fr)] rounded-[24px] bg-primary-100 px-4 py-1 desktop:rounded-[32px] desktop:px-8 desktop:py-3"
            effect={EntranceEffect.Table}
        >
            <Table
                className="table-fixed text-[15px]! max-desktop:block desktop:h-full desktop:text-16-18!"
                role="table"
            >
                <TableHeader
                    className="bg-transparent text-primary-950 max-desktop:sr-only"
                    role="rowgroup"
                >
                    <TableRow role="row">
                        <TableHead
                            className={cn(CELL, HEAD, Width.What)}
                            role="columnheader"
                            scope="col"
                        >
                            {texts.what}
                        </TableHead>
                        <TableHead
                            className={cn(CELL, HEAD)}
                            role="columnheader"
                            scope="col"
                        >
                            {texts.date}
                        </TableHead>
                        <TableHead
                            className={cn(CELL, HEAD, Width.Order)}
                            role="columnheader"
                            scope="col"
                        >
                            {texts.order}
                        </TableHead>
                        <TableHead
                            className={cn(CELL, HEAD, Width.Amount)}
                            role="columnheader"
                            scope="col"
                        >
                            {texts.value}
                        </TableHead>
                        <TableHead
                            className={cn(CELL, HEAD, Width.Amount)}
                            role="columnheader"
                            scope="col"
                        >
                            {texts.points}
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody className="max-desktop:block" role="rowgroup">
                    {entries.map((entry) => (
                        <PointsRow entry={entry} key={entry.id} />
                    ))}
                </TableBody>
                <TableFooter
                    className="bg-transparent max-desktop:block"
                    role="rowgroup"
                >
                    <TableRow className={cn(ROW, 'border-b-0!')} role="row">
                        <TableHead
                            className={cn(
                                CELL,
                                'border-b-0! text-[22px] font-extrabold! tracking-[-0.01em] max-desktop:self-center max-desktop:[grid-area:1/1/3/2] desktop:text-[26px]',
                            )}
                            colSpan={3}
                            role="rowheader"
                            scope="row"
                        >
                            {texts.balance}
                        </TableHead>
                        <TableCell
                            className={cn(
                                CELL,
                                'border-b-0! text-end font-medium! max-desktop:[grid-area:2/2]',
                            )}
                            role="cell"
                        >
                            {worth}
                        </TableCell>
                        <TableCell
                            className={cn(
                                CELL,
                                NUMBER,
                                'border-b-0! text-end font-extrabold! max-desktop:[grid-area:1/2]',
                            )}
                            role="cell"
                        >
                            {balance}
                        </TableCell>
                    </TableRow>
                </TableFooter>
            </Table>
        </Enter>
    );
}
