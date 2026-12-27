'use client';

import { amountText } from '@minomarkt/shared/amounts';
import type { ProblemCode, ProblemValues } from '@minomarkt/shared/problems';
import { TotalChangeKind } from '@minomarkt/shared/values/order';

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '~/components/ui/alert-dialog';

export type ChangedTotal = ProblemValues<typeof ProblemCode.TotalChanged>;

type Change = ChangedTotal['changes'][number];

function keyOf({ change, id, subject }: Change): string {
    return `${subject} ${change} ${id}`;
}

function OldAndNew({
    newText,
    oldCents,
}: {
    readonly newText: string;
    readonly oldCents: number;
}) {
    return (
        <span className="text-right tabular-nums">
            <del>
                <span className="sr-only">Was: </span>
                {amountText(oldCents)}
            </del>{' '}
            <strong className="font-bold">
                <span className="sr-only">Nu: </span>
                {newText}
            </strong>
        </span>
    );
}

export function ChangesWindow({
    buttonText,
    changed,
    onAgree,
    onLeave,
}: {
    readonly buttonText: string;
    readonly changed: ChangedTotal | null;
    readonly onAgree: () => void;
    readonly onLeave: () => void;
}) {
    return (
        <AlertDialog
            onOpenChange={(isOpen) => {
                if (!isOpen) {
                    onLeave();
                }
            }}
            open={changed !== null}
        >
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        Je bestelling is gewijzigd
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        Er is nog niets besteld. Klopt het zo?
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {changed && (
                    <ul className="grid gap-space-11-12">
                        {changed.changes.map((change) => (
                            <li
                                className="flex justify-between gap-space-16-20"
                                key={keyOf(change)}
                            >
                                <span className="min-w-0 wrap-anywhere">
                                    {change.name}
                                </span>
                                <OldAndNew
                                    newText={
                                        change.change === TotalChangeKind.Gone
                                            ? 'Vervallen'
                                            : amountText(change.newCents)
                                    }
                                    oldCents={change.oldCents}
                                />
                            </li>
                        ))}
                        <li className="flex justify-between gap-space-16-20 border-t-2 border-primary-200 pt-space-11-12 font-bold">
                            <span>Totaal</span>
                            <OldAndNew
                                newText={amountText(changed.newCents)}
                                oldCents={changed.oldCents}
                            />
                        </li>
                    </ul>
                )}
                <AlertDialogFooter>
                    <AlertDialogAction onClick={onAgree}>
                        {buttonText}
                    </AlertDialogAction>
                    <AlertDialogCancel>
                        Terug naar je bestelling
                    </AlertDialogCancel>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
