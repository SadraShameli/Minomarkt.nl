'use client';

import { AnimatePresence } from 'motion/react';
import {
    Component,
    type ReactNode,
    type Ref,
    type RefObject,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { play } from '~/components/motion/effects';
import { useHasChanged, useLeaving } from '~/components/motion/presence';
import { hasReducedMotion } from '~/components/motion/reduced';
import { cn } from '~/lib/utils';

export interface MovingTile {
    readonly className: string;
    readonly content: ReactNode;
    readonly id: string;
}

type Places = ReadonlyMap<Element, { readonly x: number; readonly y: number }>;

const GLIDE = 'glide';
const MOVE = { delay: 0, duration: 600 } as const;

function placesOf(tiles: readonly Element[]): Places {
    return new Map(
        tiles.map((tile) => {
            const { left, top } = tile.getBoundingClientRect();
            return [
                tile,
                { x: left + window.scrollX, y: top + window.scrollY },
            ];
        }),
    );
}

function glideFrom(before: Places, list: Element): void {
    const staying = [...list.children].filter(
        (tile) => !tile.hasAttribute('inert'),
    );
    for (const tile of staying) {
        for (const movement of tile.getAnimations()) {
            if (movement.id === GLIDE) {
                movement.cancel();
            }
        }
    }
    for (const [tile, { x, y }] of placesOf(staying)) {
        const from = before.get(tile);
        if (from && (from.x !== x || from.y !== y)) {
            const translate = `${from.x - x}px ${from.y - y}px`;
            play(tile, [{ translate }, {}], MOVE).id = GLIDE;
        }
    }
}

interface GlidingProps {
    readonly children: ReactNode;
    readonly list: RefObject<Element | null>;
    readonly order: string;
}

class Gliding extends Component<GlidingProps> {
    public override getSnapshotBeforeUpdate({
        order,
    }: GlidingProps): Places | null {
        const { list, order: next } = this.props;
        return list.current && order !== next
            ? placesOf([...list.current.children])
            : null;
    }

    public override componentDidUpdate(
        _props: GlidingProps,
        _state: unknown,
        before: Places | null,
    ): void {
        const { list } = this.props;
        if (before && list.current && !hasReducedMotion()) {
            glideFrom(before, list.current);
        }
    }

    public override render(): ReactNode {
        return this.props.children;
    }
}

function Tile({
    children,
    className,
    isAdded,
    ref,
}: {
    readonly children: ReactNode;
    readonly className: string;
    readonly isAdded: boolean;
    readonly ref?: Ref<HTMLLIElement | null>;
}) {
    const tile = useRef<HTMLLIElement>(null);
    const [fadesIn] = useState(isAdded);
    const isLeaving = useLeaving(tile);
    useImperativeHandle<HTMLLIElement | null, HTMLLIElement | null>(
        ref,
        () => tile.current,
        [],
    );

    useLayoutEffect(() => {
        if (fadesIn && tile.current && !hasReducedMotion()) {
            play(tile.current, [{ opacity: 0 }, {}], MOVE);
        }
    }, [fadesIn]);

    return (
        <li
            className={cn(
                'transition-opacity duration-600 ease-soft motion-reduce:transition-none',
                className,
                isLeaving && 'opacity-0',
            )}
            ref={tile}
        >
            {children}
        </li>
    );
}

export function MovingTiles({
    tiles,
}: {
    readonly tiles: readonly MovingTile[];
}) {
    const list = useRef<HTMLUListElement>(null);
    const order = tiles.map(({ id }) => id).join(',');
    const isChanged = useHasChanged(order);

    return (
        <ul
            className="relative grid grid-cols-2 gap-2 desktop:auto-rows-[minmax(296px,auto)] desktop:grid-cols-4 desktop:gap-4 large-text:grid-cols-1"
            ref={list}
        >
            <Gliding list={list} order={order}>
                <AnimatePresence initial={false} mode="popLayout">
                    {tiles.map(({ className, content, id }) => (
                        <Tile
                            className={className}
                            isAdded={isChanged}
                            key={id}
                        >
                            {content}
                        </Tile>
                    ))}
                </AnimatePresence>
            </Gliding>
        </ul>
    );
}
