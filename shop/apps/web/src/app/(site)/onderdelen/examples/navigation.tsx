'use client';

import { useState } from 'react';

import type { Example } from '../example-list';

import { Icon, IconName } from '~/components/icons';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '~/components/ui/accordion';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
} from '~/components/ui/breadcrumb';
import {
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
} from '~/components/ui/carousel';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';
import {
    NavigationMenu,
    NavigationMenuContent,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
    NavigationMenuTrigger,
} from '~/components/ui/navigation-menu';
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
} from '~/components/ui/pagination';
import { ScrollArea } from '~/components/ui/scroll-area';

const HERE = '#navigation';

const DISHES = ['Pizza', 'Kapsalon', 'Turkse pizza', 'Wrap', 'Salade'] as const;

const PAGES = [1, 2, 3, 4] as const;

const LAST_PAGE = 12;

const QUESTIONS = [
    {
        answer: 'Ja. Kies bij het afrekenen de dag en de tijd waarop je komt. Je ziet meteen welke tijden nog vrij zijn, en je krijgt een bericht als je eten klaarstaat.',
        question: 'Kan ik vooruit bestellen?',
    },
    {
        answer: 'Dat kan met iDEAL, met je pas of met geld als je het eten ophaalt.',
        question: 'Hoe kan ik betalen?',
    },
    {
        answer: 'Bij elk gerecht staat wat erin zit. Vraag het ons gerust als je twijfelt.',
        question: 'Waar vind ik de allergenen?',
    },
] as const;

function Trail() {
    return (
        <Breadcrumb>
            <BreadcrumbList>
                <BreadcrumbItem>
                    <BreadcrumbLink href={HERE}>Home</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbItem>
                    <BreadcrumbLink href={HERE}>Menu</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbItem>
                    <BreadcrumbPage>Kapsalon</BreadcrumbPage>
                </BreadcrumbItem>
            </BreadcrumbList>
        </Breadcrumb>
    );
}

function MainMenu() {
    return (
        <NavigationMenu aria-label="Voorbeeld van een menu">
            <NavigationMenuList>
                {['Menu', 'Pakketten'].map((title) => (
                    <NavigationMenuItem key={title}>
                        <NavigationMenuTrigger>{title}</NavigationMenuTrigger>
                        <NavigationMenuContent>
                            {DISHES.map((name, place) => (
                                <NavigationMenuLink
                                    active={place === 0}
                                    href={HERE}
                                    key={name}
                                >
                                    {name}
                                </NavigationMenuLink>
                            ))}
                        </NavigationMenuContent>
                    </NavigationMenuItem>
                ))}
            </NavigationMenuList>
        </NavigationMenu>
    );
}

function Pages() {
    const [current, setCurrent] = useState(1);
    const isFirst = current === 1;

    return (
        <Pagination>
            <PaginationContent>
                <PaginationItem>
                    <PaginationPrevious
                        aria-disabled={isFirst}
                        href={isFirst ? undefined : HERE}
                        onClick={() => setCurrent(current - 1)}
                    />
                </PaginationItem>
                {PAGES.map((page) => (
                    <PaginationItem key={page}>
                        <PaginationLink
                            aria-label={`Pagina ${page}`}
                            href={HERE}
                            isActive={page === current}
                            onClick={() => setCurrent(page)}
                        >
                            {page}
                        </PaginationLink>
                    </PaginationItem>
                ))}
                <PaginationItem>
                    <PaginationEllipsis />
                </PaginationItem>
                <PaginationItem>
                    <PaginationLink
                        aria-label={`Pagina ${LAST_PAGE}`}
                        href={HERE}
                        isActive={LAST_PAGE === current}
                        onClick={() => setCurrent(LAST_PAGE)}
                    >
                        {LAST_PAGE}
                    </PaginationLink>
                </PaginationItem>
                <PaginationItem>
                    <PaginationNext
                        href={HERE}
                        onClick={() => setCurrent(Math.min(current + 1, 4))}
                    />
                </PaginationItem>
            </PaginationContent>
        </Pagination>
    );
}

function Questions() {
    return (
        <Accordion>
            {QUESTIONS.map(({ answer, question }) => (
                <AccordionItem key={question} value={question}>
                    <AccordionTrigger>{question}</AccordionTrigger>
                    <AccordionContent>
                        <p>{answer}</p>
                        <p>
                            <a href={HERE}>Lees meer</a>
                        </p>
                    </AccordionContent>
                </AccordionItem>
            ))}
        </Accordion>
    );
}

function MoreText() {
    return (
        <Collapsible>
            <CollapsibleTrigger className="font-bold">
                Meer over kapsalon
            </CollapsibleTrigger>
            <CollapsibleContent>
                <p className="pt-space-14">
                    Friet met vlees, gesmolten kaas, salade en saus.
                </p>
            </CollapsibleContent>
        </Collapsible>
    );
}

function DishRow({
    count,
    name,
}: {
    readonly count: number;
    readonly name: string;
}) {
    return (
        <Carousel aria-label={name} className="flex flex-col gap-space-16">
            <div className="flex items-center justify-between gap-4">
                <h3 className="text-24 font-extrabold">{name}</h3>
                <div className="flex flex-none gap-space-10">
                    <CarouselPrevious aria-label="Vorige gerechten" />
                    <CarouselNext aria-label="Volgende gerechten" />
                </div>
            </div>
            <CarouselContent>
                {[...DISHES, ...DISHES].slice(0, count).map((dish, place) => (
                    <CarouselItem
                        className="w-64 rounded-corner-28 bg-primary-200 p-space-24"
                        key={`${dish}-${place}`}
                    >
                        <a className="font-bold" href={HERE}>
                            {dish}
                        </a>
                    </CarouselItem>
                ))}
            </CarouselContent>
        </Carousel>
    );
}

function LongList() {
    return (
        <ScrollArea className="h-40 pr-space-14">
            <ul>
                {[...DISHES, ...DISHES].map((name, place) => (
                    <li className="py-space-10" key={`${name}-${place}`}>
                        {name}
                    </li>
                ))}
            </ul>
        </ScrollArea>
    );
}

export const NavigationExample: Example = function NavigationExample() {
    return (
        <div className="flex min-w-0 flex-col gap-space-48">
            <Trail />
            <MainMenu />
            <Pages />
            <Questions />
            <MoreText />
            <DishRow count={10} name="Gerechten" />
            <DishRow count={1} name="Alles past" />
            <LongList />
        </div>
    );
};
