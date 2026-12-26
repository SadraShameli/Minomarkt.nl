'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';

import { Icon, IconName } from '~/components/icons';
import { Button } from '~/components/ui/button';
import { AmountField } from '~/features/menu';
import { cn } from '~/lib/utils';

export const BIN_MARK = 'data-cart-bin';

interface LineControlsProps {
    readonly className?: string;
    readonly id: Id;
    readonly name: string;
    readonly onPieces: (pieces: number) => void;
    readonly onRemove: () => void;
    readonly pieces: number;
    readonly removeText: string;
}

export function LineControls({
    className,
    id,
    name,
    onPieces,
    onRemove,
    pieces,
    removeText,
}: LineControlsProps) {
    return (
        <div
            className={cn(
                'flex items-center gap-1 [--stepper-size:var(--spacing-size-48)]',
                className,
            )}
        >
            <AmountField
                amount={pieces}
                className="noscript:hidden"
                label={`Aantal voor ${name}`}
                onChange={onPieces}
            />
            <Button
                aria-label={removeText}
                className="size-size-48 hover:bg-transparent focus-visible:-outline-offset-3 noscript:hidden [&_svg]:size-size-22"
                onClick={onRemove}
                size="icon"
                variant="destructive"
                {...{ [BIN_MARK]: id }}
            >
                <Icon name={IconName.Trash} />
            </Button>
            <p className="hidden font-bold noscript:block">
                Aantal: {pieces}
            </p>
        </div>
    );
}
