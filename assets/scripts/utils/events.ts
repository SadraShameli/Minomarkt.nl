import type {
    CartItem,
    CartResponse,
    MinoAnalyticsItem,
    MinoToastSource,
    ToastMessage,
} from '~/scripts/types';

import type { ConsentChoice } from './consent';

export interface MinoEventMap {
    'mino:cart:synchronized': CartResponse;
    'mino:cart:received': CartResponse;
    'mino:cart:elsewhere': Record<string, never>;
    'mino:cart:updated': {
        count: number;
        totalHtml: string;
    };
    'mino:cart:added': {
        productId: number;
        variationId: number;
        quantity: number;
        name: string;
        unitPrice: number;
    };
    'mino:product:viewed': {
        productId: number;
        name: string;
        unitPrice: number;
    };
    'mino:cart:removed': {
        item: MinoAnalyticsItem;
    };
    'mino:bundle:added': {
        item: MinoAnalyticsItem;
    };
    'mino:wishlist:elsewhere': Record<string, never>;
    'mino:wishlist:updated': {
        ids: number[];
    };
    'mino:wishlist:added': {
        productId: number;
    };
    'mino:wishlist:removed': {
        productId: number;
    };
    'mino:consent:saved': ConsentChoice;
    'mino:consent:moved': Record<string, never>;
    'mino:map:allowed': Record<string, never>;
    'mino:address:returned': Record<string, never>;
    'mino:part:missing': Record<string, never>;
    'mino:toast': ToastMessage;
    'mino:toasts:replaced': {
        messages: readonly ToastMessage[];
        source: MinoToastSource;
    };
    'mino:cart:undo': {
        keys: string[];
    };
    'mino:cart:restored': {
        item: CartItem;
    };
    'mino:product-options:change': Record<string, never>;
    'mino:qty:change': {
        value: number;
        key: string | null;
        productId: number | null;
    };
    'mino:coupon:applied': Record<string, never>;
    'mino:coupon:updated': Record<string, never>;
    'mino:coupon:rejected': Record<string, never>;
    'mino:checkout:answered': {
        isRefused: boolean;
    };
    'mino:checkout:updating': Record<string, never>;
    'mino:checkout:settled': {
        isFailed: boolean;
        isTooSlow: boolean;
    };
    'mino:slot:selected': Record<string, never>;
    'mino:search:performed': {
        term: string;
    };
    'mino:search:suggested': {
        field: HTMLElement;
        term: string;
        productIds: readonly string[];
        found: number;
    };
    'mino:results:replaced': Record<string, never>;
    'mino:form:placed': {
        place: HTMLElement;
    };
}

export function emit<K extends keyof MinoEventMap>(
    name: K,
    detail: MinoEventMap[K],
): void {
    document.dispatchEvent(new CustomEvent(name, { detail }));
}

export function on<K extends keyof MinoEventMap>(
    name: K,
    handler: (detail: MinoEventMap[K]) => void,
    signal?: AbortSignal,
): () => void {
    const listener = (event: Event): void => {
        handler((event as CustomEvent<MinoEventMap[K]>).detail);
    };
    document.addEventListener(name, listener, signal ? { signal } : {});
    return () => document.removeEventListener(name, listener);
}
