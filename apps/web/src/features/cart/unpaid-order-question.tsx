import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '~/components/ui/alert-dialog';

import { type AskedOrder, OrderChoice } from './cart-store';

export function UnpaidOrderQuestion({
    asked,
}: {
    readonly asked: AskedOrder | null;
}) {
    return (
        <AlertDialog
            onOpenChange={(isOpen) => {
                if (!isOpen) {
                    asked?.choose(OrderChoice.Stay);
                }
            }}
            open={asked !== null}
        >
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        Je hebt een bestelling die je nog niet hebt betaald.
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        Wil je die annuleren en je winkelmandje aanpassen?
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogAction
                        onClick={() => asked?.choose(OrderChoice.Pay)}
                    >
                        Verder met betalen
                    </AlertDialogAction>
                    <AlertDialogAction
                        onClick={() => asked?.choose(OrderChoice.Cancel)}
                        variant="secondary"
                    >
                        Annuleren en aanpassen
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
