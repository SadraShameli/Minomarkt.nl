import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { PackageOrder } from '@minomarkt/shared/shapes/cart';
import type { Package } from '@minomarkt/shared/shapes/catalogue';

import { takeTurns, type Turn } from '~/lib/do-each';
import { throwProblem } from '~/lib/problem';
import {
    assemblePackages,
    assembleSale,
    type SalePackage,
} from '~/workflows/menu/read-catalogue';
import {
    readStoredPackages,
    readStoredSale,
} from '~/workflows/menu/stored-catalogue';

import { answersFrom, type WantedLine } from './check-line';
import type { CartRow, ShopCart } from './read-cart';

type PackageAnswers = PackageOrder['items'];

export type PackageForSale = Pick<Package, 'id' | 'items' | 'name' | 'price'>;

interface PackagedRow extends CartRow {
    readonly package: NonNullable<CartRow['package']>;
}

export interface PackageCopy {
    readonly key: string;
    readonly lines: readonly PackagedRow[];
}

export function newCopyKey(): string {
    return crypto.randomUUID();
}

function isPackaged(line: CartRow): line is PackagedRow {
    return line.package !== null;
}

function likenessOf({ lines }: PackageCopy): string {
    const [first] = lines;
    return JSON.stringify([
        first?.package.packageId,
        first?.package.price,
        first?.package.items,
        lines
            .map(({ choices, package: { itemId } }) =>
                [
                    itemId,
                    ...choices
                        .map(
                            ({ choiceId, groupId }) => `${groupId}:${choiceId}`,
                        )
                        .toSorted(),
                ].join(' '),
            )
            .toSorted(),
    ]);
}

function copiesIn({ lines }: Pick<ShopCart, 'lines'>): PackageCopy[] {
    return [
        ...Map.groupBy(lines.filter(isPackaged), ({ package: { key } }) => key),
    ].map(([key, ofCopy]) => ({ key, lines: ofCopy }));
}

export function equalCopies(
    cart: Pick<ShopCart, 'lines'>,
    key: string,
): readonly [PackageCopy, ...PackageCopy[]] {
    const copies = copiesIn(cart);
    const asked = copies.find((copy) => copy.key === key);
    const [first, ...others] =
        asked === undefined
            ? []
            : copies.filter((copy) => likenessOf(copy) === likenessOf(asked));
    return first === undefined
        ? throwProblem(ProblemCode.PackageGone, {})
        : [first, ...others];
}

export function answersOfCopy({ lines }: PackageCopy): PackageAnswers {
    return lines.map(({ choices, package: { itemId } }) => ({
        choices: answersFrom(choices),
        itemId,
    }));
}

export function linesOfCopy(
    { id: packageId, items, name, price }: PackageForSale,
    answers: PackageAnswers,
    key: string,
): WantedLine[] {
    const isKnown = answers.every(({ itemId }) =>
        items.some(({ id }) => id === itemId),
    );
    if (!isKnown || items.length === 0) {
        throwProblem(ProblemCode.PackageIncomplete, {
            package: { id: packageId, name },
        });
    }
    return items.map(({ dishId, id: itemId, pieces }) => ({
        choices:
            answers.find((answer) => answer.itemId === itemId)?.choices ?? [],
        dishId,
        package: {
            itemId,
            items: items.map((item) => ({
                dishId: item.dishId,
                pieces: item.pieces,
            })),
            key,
            name,
            packageId,
            pieces,
            price,
        },
        pieces,
    }));
}

export async function readPackageForSale(
    scope: MedusaContainer,
    packageId: string,
    turn: Turn = takeTurns(),
): Promise<SalePackage> {
    const contents = await readStoredPackages(scope, [packageId], turn);
    const now = new Date();
    const stored = await readStoredSale(
        scope,
        now,
        [
            packageId,
            ...contents.packageItems.map(({ product_id }) => product_id),
        ],
        turn,
    );
    return (
        assemblePackages(assembleSale(stored, now), {
            ...stored,
            ...contents,
        }).find(({ id }) => id === packageId) ??
        throwProblem(ProblemCode.PackageGone, {})
    );
}
