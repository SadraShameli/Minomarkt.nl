'use client';

import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '~/components/ui/alert-dialog';
import { Button } from '~/components/ui/button';
import {
    Dialog,
    DialogBody,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '~/components/ui/dialog';
import {
    Drawer,
    DrawerBody,
    DrawerClose,
    DrawerContent,
    DrawerDescription,
    DrawerFooter,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from '~/components/ui/drawer';
import {
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
} from '~/components/ui/popover';
import {
    Sheet,
    SheetBody,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '~/components/ui/sheet';

import type { Example } from '~/app/(site)/onderdelen/example-list';

const DISHES = ['Pizza', 'Kapsalon', 'Turkse pizza', 'Wrap', 'Salade'] as const;

const INGREDIENTS = [
    'Tomatensaus',
    'Kaas',
    'Champignons',
    'Paprika',
    'Ui',
    'Olijven',
    'Mais',
    'Rucola',
    'Knoflooksaus',
    'Sambal',
    'Komkommer',
    'Sla',
    'Tomaat',
    'Feta',
    'Jalapeño',
    'Ananas',
] as const;

function Ingredients() {
    return (
        <ul>
            {INGREDIENTS.map((name) => (
                <li
                    className="border-b-2 border-primary-100 py-space-14"
                    key={name}
                >
                    {name}
                </li>
            ))}
        </ul>
    );
}

function SmallWindow() {
    return (
        <Dialog>
            <DialogTrigger render={<Button />}>Tweede venster</DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Nog een venster</DialogTitle>
                </DialogHeader>
                <DialogBody>
                    <DialogDescription>
                        Dit venster ligt over het eerste.
                    </DialogDescription>
                </DialogBody>
            </DialogContent>
        </Dialog>
    );
}

function DishWindow() {
    return (
        <Dialog>
            <DialogTrigger render={<Button />}>Venster</DialogTrigger>
            <DialogContent>
                <form onSubmit={(event) => event.preventDefault()}>
                    <DialogHeader>
                        <DialogTitle>Pizza vegetariana</DialogTitle>
                    </DialogHeader>
                    <DialogBody>
                        <DialogDescription>
                            Kies wat je op je pizza wilt.
                        </DialogDescription>
                        <Ingredients />
                    </DialogBody>
                    <DialogFooter>
                        <DialogClose render={<Button />}>Klaar</DialogClose>
                        <SmallWindow />
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function RemoveWindow() {
    return (
        <AlertDialog>
            <AlertDialogTrigger render={<Button />}>Vraag</AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Winkelmandje leegmaken?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Je gerechten gaan uit je winkelmandje.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel render={<Button />}>
                        Leegmaken
                    </AlertDialogCancel>
                    <AlertDialogCancel>Terug</AlertDialogCancel>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

function DishDrawer() {
    return (
        <Drawer>
            <DrawerTrigger render={<Button />}>Van onderen</DrawerTrigger>
            <DrawerContent>
                <DrawerHeader>
                    <DrawerTitle>Kapsalon</DrawerTitle>
                </DrawerHeader>
                <DrawerBody>
                    <DrawerDescription>
                        Kies wat je op je kapsalon wilt.
                    </DrawerDescription>
                    <Ingredients />
                </DrawerBody>
                <DrawerFooter>
                    <DrawerClose render={<Button />}>Klaar</DrawerClose>
                </DrawerFooter>
            </DrawerContent>
        </Drawer>
    );
}

function CategoryDrawer() {
    return (
        <Drawer>
            <DrawerTrigger render={<Button />}>Donker</DrawerTrigger>
            <DrawerContent tone="dark">
                <DrawerHeader>
                    <DrawerTitle>Categorieën</DrawerTitle>
                </DrawerHeader>
                <DrawerBody>
                    <ul>
                        {DISHES.map((name) => (
                            <li className="py-space-14 font-bold" key={name}>
                                {name}
                            </li>
                        ))}
                    </ul>
                </DrawerBody>
            </DrawerContent>
        </Drawer>
    );
}

function FilterSheet() {
    return (
        <Sheet>
            <SheetTrigger render={<Button />}>Van opzij</SheetTrigger>
            <SheetContent>
                <SheetHeader>
                    <SheetTitle>Filters</SheetTitle>
                </SheetHeader>
                <SheetBody>
                    <SheetDescription>Kies je ingrediënten.</SheetDescription>
                    <Ingredients />
                </SheetBody>
                <SheetFooter>
                    <SheetClose render={<Button className="flex-1" />}>
                        Toon gerechten
                    </SheetClose>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}

function IndexSheet() {
    return (
        <Sheet>
            <SheetTrigger render={<Button />}>Van boven</SheetTrigger>
            <SheetContent side="top">
                <SheetHeader>
                    <SheetTitle>Hele menukaart</SheetTitle>
                </SheetHeader>
                <SheetBody>
                    <ul className="grid grid-cols-2 font-extrabold">
                        {DISHES.map((name) => (
                            <li className="py-space-11" key={name}>
                                {name}
                            </li>
                        ))}
                    </ul>
                </SheetBody>
            </SheetContent>
        </Sheet>
    );
}

function Explanation() {
    return (
        <Popover>
            <PopoverTrigger render={<Button />}>Uitleg</PopoverTrigger>
            <PopoverContent>
                <PopoverHeader>
                    <PopoverTitle>Statiegeld</PopoverTitle>
                    <PopoverDescription>
                        Je krijgt het terug als je je blikje inlevert.
                    </PopoverDescription>
                </PopoverHeader>
            </PopoverContent>
        </Popover>
    );
}

export const WindowsExample: Example = function WindowsExample() {
    return (
        <div className="flex flex-wrap items-center gap-space-16">
            <DishWindow />
            <RemoveWindow />
            <DishDrawer />
            <CategoryDrawer />
            <FilterSheet />
            <IndexSheet />
            <Explanation />
        </div>
    );
};
