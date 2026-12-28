import {
    addingLines,
    type CartChange,
    changeOf,
    nextPosition,
    REFRESH,
} from '~/workflows/cart/change-cart';
import { type AcceptedLine, isSameDish } from '~/workflows/cart/check-line';
import type { CartRow, ShopCart } from '~/workflows/cart/read-cart';

const NEW_LINE = 'new:';

function rowOf(line: AcceptedLine, name: string, position: number): CartRow {
    const { choices, pieceCents, pieces, variantId } = line;
    return {
        categoryIds: [],
        choices,
        depositCents: 0,
        dishCents: pieceCents,
        dishId: line.dishId,
        id: `${NEW_LINE}${position}`,
        isOffer: false,
        name,
        package: line.package,
        pieces,
        position,
        requiresShipping: false,
        saved: {
            choices,
            isCustomPrice: true,
            isTaxInclusive: true,
            package: line.package,
            unitPrice: pieceCents / 100,
        },
        variantId,
        vatRate: null,
    };
}

export class AgainBasket {
    readonly #before: ShopCart;
    readonly #added = new Map<string, AcceptedLine>();
    #cart: ShopCart;

    constructor(cart: ShopCart) {
        this.#before = cart;
        this.#cart = cart;
    }

    get cart(): ShopCart {
        return this.#cart;
    }

    put(lines: readonly AcceptedLine[], name: string): void {
        for (const line of lines) {
            const same = this.#cart.lines.find((row) => isSameDish(row, line));
            if (same) {
                this.#raise(same.id, line.pieces);
            } else {
                this.#add(line, name);
            }
        }
    }

    change(): CartChange {
        const { id, lines } = this.#before;
        const pieces = new Map(
            this.#cart.lines.map((row) => [row.id, row.pieces]),
        );
        const added = [...this.#added].map(([rowId, line]) => ({
            ...line,
            pieces: pieces.get(rowId) ?? line.pieces,
        }));
        const rewritten = lines.flatMap((row) => {
            const quantity = pieces.get(row.id) ?? row.pieces;
            return quantity === row.pieces
                ? []
                : [{ data: { quantity }, lineId: row.id }];
        });
        const position = nextPosition(this.#before);
        return changeOf(id, {
            added:
                added.length === 0
                    ? []
                    : addingLines(
                          { ...this.#before, lines: [] },
                          added,
                          (index) => position + index,
                      ).added,
            answer: id,
            refresh: rewritten.length === 0 ? null : REFRESH,
            rewritten,
        });
    }

    #add(line: AcceptedLine, name: string): void {
        const row = rowOf(line, name, nextPosition(this.#cart));
        this.#added.set(row.id, line);
        this.#cart = { ...this.#cart, lines: [...this.#cart.lines, row] };
    }

    #raise(rowId: string, pieces: number): void {
        this.#cart = {
            ...this.#cart,
            lines: this.#cart.lines.map((row) =>
                row.id === rowId
                    ? { ...row, pieces: row.pieces + pieces }
                    : row,
            ),
        };
    }
}
