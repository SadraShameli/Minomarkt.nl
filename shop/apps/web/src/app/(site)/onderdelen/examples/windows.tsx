'use client';

import { useState } from 'react';

import type { Example } from '../example-list';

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
    Command,
    CommandDialog,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '~/components/ui/command';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from '~/components/ui/context-menu';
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
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import {
    HoverCard,
    HoverCardContent,
    HoverCardTrigger,
} from '~/components/ui/hover-card';
import {
    Menubar,
    MenubarContent,
    MenubarItem,
    MenubarMenu,
    MenubarSub,
    MenubarSubContent,
    MenubarSubTrigger,
    MenubarTrigger,
} from '~/components/ui/menubar';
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
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '~/components/ui/tooltip';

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

const LAYOUTS = ['Klein', 'Groot'] as const;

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

function SearchWindow() {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <>
            <Button onClick={() => setIsOpen(true)}>Zoekvenster</Button>
            <CommandDialog onOpenChange={setIsOpen} open={isOpen}>
                <Command>
                    <CommandInput placeholder="Zoek een gerecht" />
                    <CommandList>
                        <CommandEmpty>Geen gerechten gevonden.</CommandEmpty>
                        <CommandGroup heading="Gerechten">
                            {DISHES.map((name) => (
                                <CommandItem key={name}>{name}</CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </CommandDialog>
        </>
    );
}

function SortMenu() {
    const [layout, setLayout] = useState<string>(LAYOUTS[0]);
    const [hasPhotos, setHasPhotos] = useState(true);

    return (
        <DropdownMenu>
            <DropdownMenuTrigger render={<Button />}>
                Keuzemenu
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-60">
                <DropdownMenuGroup>
                    <DropdownMenuLabel>Kaarten</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                        onValueChange={setLayout}
                        value={layout}
                    >
                        {LAYOUTS.map((name) => (
                            <DropdownMenuRadioItem key={name} value={name}>
                                {name}
                            </DropdownMenuRadioItem>
                        ))}
                    </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem
                    checked={hasPhotos}
                    onCheckedChange={setHasPhotos}
                >
                    Foto’s tonen
                </DropdownMenuCheckboxItem>
                <DropdownMenuItem disabled>Afdrukken</DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function DishMenubar() {
    return (
        <Menubar>
            <MenubarMenu>
                <MenubarTrigger>Menu</MenubarTrigger>
                <MenubarContent>
                    <MenubarItem>Alle gerechten</MenubarItem>
                    <MenubarSub>
                        <MenubarSubTrigger>Pizza</MenubarSubTrigger>
                        <MenubarSubContent>
                            <MenubarItem>Margherita</MenubarItem>
                            <MenubarItem>Vegetariana</MenubarItem>
                        </MenubarSubContent>
                    </MenubarSub>
                </MenubarContent>
            </MenubarMenu>
            <MenubarMenu>
                <MenubarTrigger>Pakketten</MenubarTrigger>
                <MenubarContent>
                    <MenubarItem>Alle pakketten</MenubarItem>
                </MenubarContent>
            </MenubarMenu>
        </Menubar>
    );
}

function SmallLayers() {
    return (
        <>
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
            <Tooltip>
                <TooltipTrigger render={<Button />}>Korte uitleg</TooltipTrigger>
                <TooltipContent>Zonder vlees</TooltipContent>
            </Tooltip>
            <HoverCard>
                <HoverCardTrigger
                    className="font-bold link-line-always"
                    href="#windows"
                >
                    Kapsalon
                </HoverCardTrigger>
                <HoverCardContent>
                    Friet met vlees, kaas en salade.
                </HoverCardContent>
            </HoverCard>
            <ContextMenu>
                <ContextMenuTrigger className="rounded-corner-28 bg-primary-100 p-space-24">
                    Klik hier met rechts
                </ContextMenuTrigger>
                <ContextMenuContent>
                    <ContextMenuItem>Bekijken</ContextMenuItem>
                    <ContextMenuSeparator />
                    <ContextMenuItem>Bewaren</ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>
        </>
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
            <SearchWindow />
            <SortMenu />
            <DishMenubar />
            <SmallLayers />
        </div>
    );
};
