import { syncWishlist } from '~/scripts/blocks/wishlist';
import { type List, LIST_LOADED_EVENT } from '~/scripts/listing';
import { MOTION_QUERY, on } from '~/scripts/utils';

enum WishlistSelector {
    Wishlist = '[data-mino-wishlist]',
    Empty = '[data-mino-wishlist-empty]',
    Item = 'li',
    Remove = '[data-mino-wishlist-toggle]',
    Clear = '[data-mino-list-clear]:not([hidden])',
}

const LEAVE_DURATION = 300;

async function fadeOut(item: HTMLElement): Promise<void> {
    item.inert = true;
    if (!window.matchMedia(MOTION_QUERY).matches) {
        return;
    }

    await item.animate([{ opacity: 0, scale: 0.94 }], {
        duration: LEAVE_DURATION,
        easing: 'ease',
        fill: 'forwards',
    }).finished;
}

class WishlistPage {
    public constructor(
        private readonly root: HTMLElement,
        private readonly empty: HTMLElement,
        private readonly list: List,
    ) {
        root.addEventListener(LIST_LOADED_EVENT, syncWishlist);
        on('mino:wishlist:removed', ({ productId }) => {
            void this.remove(productId);
        });
        on('mino:wishlist:added', () => this.follow());
        on('mino:wishlist:elsewhere', () => this.follow());
    }

    private follow(): void {
        const isEmpty = window.MinoData.wishlistIds.length === 0;
        this.root.hidden = isEmpty;
        this.empty.hidden = !isEmpty;
        if (!isEmpty) {
            void this.list.refresh();
        }
    }

    private get items(): HTMLElement[] {
        return [
            ...this.root.querySelectorAll<HTMLElement>(WishlistSelector.Remove),
        ]
            .map((remove) => remove.closest<HTMLElement>(WishlistSelector.Item))
            .filter((item) => item !== null);
    }

    private async remove(productId: number): Promise<void> {
        const items = this.items;
        const place = items.findIndex(
            (item) =>
                item.querySelector<HTMLElement>(WishlistSelector.Remove)
                    ?.dataset.minoWishlistToggle === String(productId),
        );
        const item = items[place];
        if (item) {
            await fadeOut(item);
        }

        const focused = document.activeElement;
        const movesFocus =
            item !== undefined &&
            (focused === null ||
                focused === document.body ||
                item.contains(focused));
        if (window.MinoData.wishlistIds.length === 0) {
            this.showEmpty(movesFocus);
        } else {
            if (!(await this.list.refresh())) {
                item?.remove();
            }
            if (movesFocus) {
                this.focusAt(place);
            }
        }
    }

    private focusAt(place: number): void {
        const { items } = this;
        const next = items[Math.min(place, items.length - 1)];
        (
            next?.querySelector<HTMLElement>(WishlistSelector.Remove) ??
            this.root.querySelector<HTMLElement>(WishlistSelector.Clear)
        )?.focus({ preventScroll: true });
    }

    private showEmpty(movesFocus: boolean): void {
        this.root.hidden = true;
        this.empty.hidden = false;
        if (movesFocus) {
            this.empty.tabIndex = -1;
            this.empty.focus({ preventScroll: true });
            this.empty.scrollIntoView({ block: 'nearest' });
        }
    }
}

export function initWishlist(root: HTMLElement, lists: List[]): void {
    const wishlist = root.querySelector<HTMLElement>(WishlistSelector.Wishlist);
    const empty = root.querySelector<HTMLElement>(WishlistSelector.Empty);
    const list = lists.find((candidate) => candidate.root === wishlist);
    if (wishlist && empty && list) {
        new WishlistPage(wishlist, empty, list);
    }
}
