import { amountText } from '@minomarkt/shared/amounts';

import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';

import {
    type ChosenWay,
    lastButtonText,
    type PayPlace,
} from './ways-to-pay';

export function LastButton({
    chosen,
    isDisabled,
    isSending,
    place,
    totalCents,
}: {
    readonly chosen: ChosenWay | null;
    readonly isDisabled: boolean;
    readonly isSending: boolean;
    readonly place: PayPlace;
    readonly totalCents: number;
}) {
    return (
        <div className="mt-space-24 grid gap-3 desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-center desktop:gap-5">
            <p className="flex items-baseline justify-between leading-[1.1] desktop:block">
                Totaal inclusief btw{' '}
                <strong className="text-[27px] font-extrabold tracking-[-0.02em] tabular-nums desktop:block desktop:text-[36px]">
                    {amountText(totalCents)}
                </strong>
            </p>
            <Button
                aria-disabled={isSending || undefined}
                disabled={isDisabled}
                onClick={(event) => {
                    if (isSending) {
                        event.preventDefault();
                    }
                }}
                type="submit"
            >
                {isSending ? (
                    <>
                        <Spinner className="size-size-24 border-3" />
                        Even geduld
                    </>
                ) : (
                    lastButtonText(place, totalCents, chosen)
                )}
            </Button>
        </div>
    );
}
