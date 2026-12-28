'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { CartLine, CartPackage } from '@minomarkt/shared/shapes/cart';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import type { ReactNode, RefObject } from 'react';

import {
    MessageSource,
    MessageType,
    showMessage,
    showMissingPart,
} from '~/components/messages';
import { ItemsNowPlace } from '~/features/menu/menu-now';
import type { SeenPackage } from '~/features/menu/order-actions';
import { answerInTime } from '~/lib/answer-in-time';
import { holdPress } from '~/lib/press-guard';
import { currentQueryClient } from '~/lib/query/query-client';

import type { RefusedDish } from './dish-form';
import { orderWindow } from './order-window-part';
import type { RefusedPackage } from './package-window';

export const OPENER_MARK = 'data-order-opener';

export const WindowKind = {
    Dish: 'dish',
    Package: 'package',
} as const;

export type WindowKind = (typeof WindowKind)[keyof typeof WindowKind];

export interface DishRequest {
    readonly again?: RefusedDish;
    readonly address: string;
    readonly change?: CartLine | undefined;
    readonly kind: typeof WindowKind.Dish;
    readonly opener: HTMLElement | null;
    readonly startChoiceId?: Id | undefined;
}

export interface PackageRequest {
    readonly again?: RefusedPackage;
    readonly address: string;
    readonly change?: CartPackage | undefined;
    readonly kind: typeof WindowKind.Package;
    readonly opener: HTMLElement | null;
    readonly picture?: ReactNode | undefined;
}

export type WindowRequest = DishRequest | PackageRequest;

export interface OpenedWindow {
    readonly content: ReactNode;
    readonly isOpen: boolean;
    readonly number: number;
    readonly opener: HTMLElement | null;
    readonly startAt: RefObject<HTMLElement | null>;
}

type Loaded =
    { readonly content: ReactNode } | { readonly showFault: () => void };

type StartAt = OpenedWindow['startAt'];

const SOON_MS = 50;

let opened: OpenedWindow | null = null;
let lastNumber = 0;
const listeners = new Set<() => void>();

function change(next: OpenedWindow): void {
    opened = next;
    listeners.forEach((tell) => {
        tell();
    });
}

export function followWindow(tell: () => void): () => void {
    listeners.add(tell);
    return () => {
        listeners.delete(tell);
    };
}

export function readWindow(): OpenedWindow | null {
    return opened;
}

export function closeWindow(): void {
    lastNumber += 1;
    if (opened?.isOpen) {
        change({ ...opened, isOpen: false });
    }
}

function faultOf(text: string): Loaded {
    return {
        showFault: () => {
            showMessage({
                kind: MessageType.Error,
                source: MessageSource.Page,
                text,
            });
        },
    };
}

function reopenerHere(): (request: WindowRequest) => void {
    const { pathname } = window.location;
    return (request) => {
        if (!opened?.isOpen && window.location.pathname === pathname) {
            void openWindow(request);
        }
    };
}

async function loadDish(
    request: DishRequest,
    startAt: StartAt,
): Promise<Loaded> {
    const { address, again, change: line, startChoiceId } = request;
    const reopen = reopenerHere();
    const [{ DishWindow }, { dishWindow }] = await Promise.all([
        import('./dish-window'),
        import('./window-queries'),
    ]);
    const known = await answerInTime(() =>
        currentQueryClient().fetchQuery(dishWindow(address)),
    );
    if (typeof known === 'string') {
        return faultOf(known);
    }
    const { depositMode, dish, hasStockAlert } = known;
    if (hasStockAlert && dish.availability === DishAvailability.SoldOut) {
        await import('./stock-alert');
    }
    return {
        content: (
            <ItemsNowPlace ids={[dish.id]}>
                <DishWindow
                    again={again}
                    change={line}
                    depositMode={depositMode}
                    dish={dish}
                    hasStockAlert={hasStockAlert}
                    onDone={closeWindow}
                    onRefused={(refused) => {
                        reopen({ ...request, again: refused });
                    }}
                    startAt={startAt}
                    startChoiceId={startChoiceId}
                />
            </ItemsNowPlace>
        ),
    };
}

async function loadPackage(
    request: PackageRequest,
    startAt: StartAt,
): Promise<Loaded> {
    const { address, again, change: line, picture } = request;
    const reopen = reopenerHere();
    const [{ PackageWindow }, { packageWindow }] = await Promise.all([
        import('./package-window'),
        import('./window-queries'),
    ]);
    const known = await answerInTime(() =>
        currentQueryClient().fetchQuery(packageWindow(address)),
    );
    return typeof known === 'string'
        ? faultOf(known)
        : {
              content: (
                  <ItemsNowPlace
                      ids={[known.offered, ...known.dishes].map(({ id }) => id)}
                  >
                      <PackageWindow
                          {...known}
                          again={again}
                          change={line}
                          onDone={closeWindow}
                          onRefused={(refused) => {
                              reopen({ ...request, again: refused });
                          }}
                          picture={picture}
                          startAt={startAt}
                      />
                  </ItemsNowPlace>
              ),
          };
}

async function load(request: WindowRequest, startAt: StartAt): Promise<Loaded> {
    try {
        const [loaded] = await Promise.all([
            request.kind === WindowKind.Dish
                ? loadDish(request, startAt)
                : loadPackage(request, startAt),
            orderWindow.load(),
        ]);
        return loaded;
    } catch (error) {
        reportError(error);
        return { showFault: showMissingPart };
    }
}

function soon(): Promise<null> {
    return new Promise((resolve) => {
        window.setTimeout(resolve, SOON_MS, null);
    });
}

export async function openWindow(request: WindowRequest): Promise<void> {
    holdPress()();
    lastNumber += 1;
    const number = lastNumber;
    const startAt: StartAt = { current: null };
    const loading = load(request, startAt);

    const show = (content: ReactNode): void => {
        change({
            content,
            isOpen: true,
            number,
            opener: request.opener,
            startAt,
        });
    };

    if ((await Promise.race([loading, soon()])) === null) {
        if (number !== lastNumber) {
            return;
        }
        show(null);
    }
    const loaded = await loading;
    if (number !== lastNumber) {
        return;
    }
    if ('content' in loaded) {
        show(loaded.content);
    } else {
        closeWindow();
        loaded.showFault();
    }
}

function savesData(): boolean {
    const connection: unknown = Reflect.get(navigator, 'connection');
    return (
        typeof connection === 'object' &&
        connection !== null &&
        Reflect.get(connection, 'saveData') === true
    );
}

export async function seePackage(address: string): Promise<SeenPackage> {
    const part = await import('./see-package');
    return part.seePackage(address);
}

export async function prepareWindow(
    kind: WindowKind,
    address: string,
): Promise<void> {
    if (savesData()) {
        return;
    }
    try {
        const [{ dishWindow, packageWindow }] = await Promise.all([
            import('./window-queries'),
            kind === WindowKind.Dish
                ? import('./dish-window')
                : import('./package-window'),
            orderWindow.load(),
        ]);
        const client = currentQueryClient();
        await (kind === WindowKind.Dish
            ? client.prefetchQuery(dishWindow(address))
            : client.prefetchQuery(packageWindow(address)));
    } catch {
        return;
    }
}
