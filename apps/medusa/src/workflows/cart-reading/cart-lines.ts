import { priceOfPiece } from '@minomarkt/money';
import { mustChoose } from '@minomarkt/shared/choices/must-choose';
import type { Amounts } from '@minomarkt/shared/shapes/amounts';
import type { CartLine, CartPackage } from '@minomarkt/shared/shapes/cart';
import { DishUnit } from '@minomarkt/shared/values/catalogue';
import { AmountPart, DepositMode } from '@minomarkt/shared/values/order';

import { equalCopies, type PackageCopy } from '~/workflows/cart/package-lines';
import type { CartRow } from '~/workflows/cart/read-cart';

import {
    mostPieces,
    problemsOfPackage,
    problemsOfRow,
    type SaleFacts,
} from './cart-problems';

export interface LineFacts extends SaleFacts {
    readonly amounts: Amounts;
    readonly depositMode: DepositMode;
    readonly isHeld: boolean;
    readonly rows: readonly CartRow[];
}

function sum(values: readonly number[]): number {
    return values.reduce((total, value) => total + value, 0);
}

function grossOf({ lines }: Amounts, rowId: string): number {
    return (
        lines.find(
            ({ lineId, part }) => lineId === rowId && part === AmountPart.Goods,
        )?.grossCents ?? 0
    );
}

function toLine(
    row: CartRow,
    copies: readonly CartRow[],
    facts: LineFacts,
): Omit<CartLine, 'maximumPieces'> {
    const { amounts, depositMode, isHeld, rows, sale } = facts;
    const dish = sale.dishes.get(row.dishId)?.dish;
    const wasCents = dish?.offer?.wasCents ?? null;
    const pieces = sum(copies.map((copy) => copy.pieces));
    return {
        id: row.id,
        position: row.position,
        dishId: row.dishId,
        googleId: dish?.googleId ?? row.dishId,
        googleName: dish?.googleName,
        address: dish?.address ?? '',
        localAddress: dish?.localAddress,
        name: row.name,
        photo: dish?.photo ?? null,
        choices: row.choices,
        hasChoices: dish?.hasChoices ?? false,
        preorder: dish?.preorder ?? null,
        pieces,
        pieceCents: priceOfPiece(row),
        unit: dish?.unit ?? DishUnit.Piece,
        wasPieceCents:
            wasCents === null
                ? null
                : priceOfPiece({ choices: row.choices, dishCents: wasCents }),
        totalCents: sum(copies.map(({ id }) => grossOf(amounts, id))),
        depositCents:
            depositMode === DepositMode.Off ? 0 : row.depositCents * pieces,
        problems: isHeld ? [] : problemsOfRow(row, rows, facts),
    };
}

export function toCartLines(facts: LineFacts): CartLine[] {
    return facts.rows
        .filter((row) => row.package === null)
        .map((row) => ({
            ...toLine(row, [row], facts),
            maximumPieces: mostPieces(
                [{ ...row, pieces: 1 }],
                row.pieces,
                facts.rows.filter(({ id }) => id !== row.id),
                facts,
            ),
        }));
}

export function packagesIn(
    rows: readonly CartRow[],
): (readonly [PackageCopy, ...PackageCopy[]])[] {
    const seen = new Set<string>();
    return rows.flatMap(({ package: ordered }) => {
        if (ordered === null || seen.has(ordered.key)) {
            return [];
        }
        const copies = equalCopies({ lines: rows }, ordered.key);
        for (const { key } of copies) {
            seen.add(key);
        }
        return [copies];
    });
}

export function toCartPackages(facts: LineFacts): CartPackage[] {
    return packagesIn(facts.rows).flatMap((copies): CartPackage[] => {
        const [first] = copies;
        const ordered = first.lines[0]?.package;
        if (ordered === undefined) {
            return [];
        }
        const offered = facts.packages.find(
            ({ id }) => id === ordered.packageId,
        );
        const inCopies = copies.flatMap((copy) => copy.lines);
        const ownIds = new Set(inCopies.map(({ id }) => id));
        const lines = first.lines.map((row) => {
            const line = toLine(
                row,
                inCopies.filter(
                    (other) => other.package.itemId === row.package.itemId,
                ),
                facts,
            );
            return {
                ...line,
                itemId: row.package.itemId,
                maximumPieces: line.pieces,
            };
        });
        const problems = facts.isHeld ? [] : problemsOfPackage(copies, facts);
        const dishesCents = sum(lines.map(({ totalCents }) => totalCents));
        const savingCents = sum(
            copies.map(
                ({ key }) =>
                    facts.amounts.packages.find((saved) => saved.key === key)
                        ?.savingCents ?? 0,
            ),
        );
        return [
            {
                key: first.key,
                position: Math.min(
                    ...first.lines.map(({ position }) => position),
                ),
                packageId: ordered.packageId,
                googleId: offered?.googleId ?? ordered.packageId,
                googleName: offered?.googleName,
                address: offered?.address ?? '',
                localAddress: offered?.localAddress,
                name: ordered.name,
                photo: offered?.squarePhoto ?? offered?.photo ?? null,
                pieces: copies.length,
                maximumPieces:
                    problems.length > 0
                        ? copies.length
                        : mostPieces(
                              first.lines,
                              copies.length,
                              facts.rows.filter(({ id }) => !ownIds.has(id)),
                              facts,
                          ),
                hasChoices:
                    offered !== undefined &&
                    first.lines.some(({ dishId }) => {
                        const dish = facts.sale.dishes.get(dishId)?.dish;
                        return dish !== undefined && mustChoose(dish);
                    }),
                lines,
                dishesCents,
                savingCents,
                totalCents: dishesCents - savingCents,
                problems,
            },
        ];
    });
}
