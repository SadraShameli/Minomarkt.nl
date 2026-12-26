'use client';

import {
    MessagePlace,
    MessageSource,
    MessageType,
    replaceMessages,
    showMessage,
    showMissingPart,
} from '~/components/messages';
import { Button } from '~/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '~/components/ui/dialog';

const CART_LINK = { address: '/cart/', text: 'Winkelmandje bekijken' };

function DishDrawing() {
    return (
        <svg aria-hidden className="size-full" viewBox="0 0 52 52">
            <rect className="fill-primary-200" height="52" width="52" />
            <circle className="fill-primary-600" cx="26" cy="26" r="15" />
        </svg>
    );
}

function showAdded() {
    showMessage({
        kind: MessageType.Success,
        link: CART_LINK,
        photo: <DishDrawing />,
        source: MessageSource.Cart,
        text: 'Kapsalon toegevoegd aan winkelmandje',
    });
}

function showRemoved() {
    showMessage({
        kind: MessageType.Success,
        source: MessageSource.Cart,
        text: 'Lahmacun verwijderd',
        undo: { key: 'example', run: showAdded },
    });
}

function showError() {
    showMessage({
        kind: MessageType.Error,
        text: 'Kies een tijd tussen 16:00 tot 21:00.',
    });
}

function showInfo() {
    showMessage({
        kind: MessageType.Info,
        lines: ['Je mandje is bijgewerkt.', 'Er zijn nog 2 porties.'],
        text: 'Je mandje is bijgewerkt. Er zijn nog 2 porties.',
    });
}

function replaceCart() {
    replaceMessages(MessageSource.Cart, [
        { kind: MessageType.Info, text: 'De korting is toegepast.' },
    ]);
}

export function MessagesExample() {
    return (
        <div className="flex flex-wrap gap-space-14">
            <Button onClick={showAdded}>Toevoegen</Button>
            <Button onClick={showRemoved} variant="dark">
                Verwijderen
            </Button>
            <Button onClick={showError} variant="secondary">
                Fout
            </Button>
            <Button onClick={showInfo} variant="secondary">
                Uitleg
            </Button>
            <Button onClick={replaceCart} variant="secondary">
                Vervangen
            </Button>
            <Button onClick={showMissingPart} variant="secondary">
                Onderdeel mist
            </Button>
            <Dialog>
                <DialogTrigger render={<Button variant="secondary" />}>
                    Venster
                </DialogTrigger>
                <DialogContent>
                    <DialogTitle>Voorbeeld van een venster</DialogTitle>
                    <Button onClick={showError} variant="secondary">
                        Fout in venster
                    </Button>
                    <DialogFooter>
                        <Button onClick={showAdded}>Voeg toe</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <div
                className="fixed inset-x-0 bottom-0 z-40 mx-auto mb-4 flex w-fit rounded-pill bg-white p-2 shadow-float"
                data-messages-above
            >
                <Button size="bar" variant="dark">
                    Bestel online
                </Button>
            </div>
            <MessagePlace />
        </div>
    );
}
