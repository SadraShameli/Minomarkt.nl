'use client';

import { useRef } from 'react';

import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '~/components/ui/accordion';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '~/components/ui/table';

import { enterFoldContent, FOLD_PART_MARK } from './fold-content';
import { COOKIE_LIST_TEXTS, KIND_TITLES } from './notice/texts';
import { type ConsentService, SERVICES, type StoredValue } from './services';

const PART = { [FOLD_PART_MARK]: '' };
const HEADING = 'mt-space-22 mb-1.5 text-18 leading-[1.3] font-bold';
const CELL =
    'h-auto p-3 px-2.5 align-top leading-[1.35] whitespace-normal wrap-anywhere first:w-auto first:pl-4.5 last:pr-2.5 last:pl-2.5 desktop:h-auto desktop:px-2.5 desktop:py-3 desktop:first:pl-4.5 desktop:last:pr-2.5 narrow:first:pl-4.5 tablet:first:w-auto low:h-auto lowest:h-auto @max-[680px]:p-0! lowest:narrow:h-auto';
const STACKED_CELL =
    '@max-[680px]:mt-1 @max-[680px]:grid @max-[680px]:w-auto @max-[680px]:grid-cols-[122px_minmax(0,1fr)] @max-[680px]:gap-2';

export function CookieTable() {
    const list = useRef<HTMLDivElement>(null);
    const open = useRef<readonly string[]>([]);

    const enterOpened = (names: readonly string[]): void => {
        const opened = names.filter((name) => !open.current.includes(name));
        open.current = names;
        for (const fold of list.current?.querySelectorAll<HTMLElement>(
            '[data-service]',
        ) ?? []) {
            if (opened.includes(fold.dataset.service ?? '')) {
                enterFoldContent(fold);
            }
        }
    };

    return (
        <Accordion
            className="gap-space-10 border-t-0"
            data-not-typeset=""
            multiple
            onValueChange={enterOpened}
            ref={list}
        >
            {SERVICES.map((service) => (
                <ServiceFold key={service.name} service={service} />
            ))}
        </Accordion>
    );
}

function ServiceFold({ service }: { readonly service: ConsentService }) {
    return (
        <AccordionItem
            className="rounded-[21px] border-b-0 bg-primary-100 desktop:rounded-[28px]"
            data-service={service.name}
            value={service.name}
        >
            <AccordionTrigger className="mx-0 min-h-14 justify-start gap-space-14 px-4 py-2.75 pr-3.5 text-[16px] leading-[1.2] font-extrabold focus-visible:rounded-[21px] desktop:min-h-19 desktop:gap-space-14 desktop:px-6.5 desktop:py-3.5 desktop:pr-5.5 desktop:text-[21px] desktop:focus-visible:rounded-[28px] large-text:flex-wrap [&>svg]:size-size-22">
                {service.name}
                <span className="ml-auto text-[14px] font-medium tracking-normal desktop:text-[16px] large-text:ml-0">
                    {KIND_TITLES[service.kind]}
                </span>
            </AccordionTrigger>
            <AccordionContent className="@container max-w-none px-2.75 pb-3.5 text-[15px] leading-normal desktop:px-6.5 desktop:pb-7 desktop:text-[17px]">
                <h4 className={`${HEADING} mt-1.5 max-desktop:px-1.5`} {...PART}>
                    {COOKIE_LIST_TEXTS.use}
                </h4>
                <p className="max-desktop:px-1.5" {...PART}>
                    {service.use}
                </p>
                <h4 className={`${HEADING} max-desktop:px-1.5`} {...PART}>
                    {COOKIE_LIST_TEXTS.sharing}
                </h4>
                <p className="max-desktop:px-1.5" {...PART}>
                    {service.sharing}
                </p>
                <h4 className={`${HEADING} max-desktop:px-1.5`} {...PART}>
                    {COOKIE_LIST_TEXTS.title}
                </h4>
                {service.stored.length === 0 ? (
                    <p className="max-desktop:px-1.5" {...PART}>
                        {COOKIE_LIST_TEXTS.nothingStored}
                    </p>
                ) : (
                    <StoredTable stored={service.stored} />
                )}
            </AccordionContent>
        </AccordionItem>
    );
}

function StoredTable({ stored }: { readonly stored: readonly StoredValue[] }) {
    const { name, period, purpose } = COOKIE_LIST_TEXTS;

    return (
        <div {...PART}>
            <Table
                className="table-fixed text-[16px] desktop:text-[16px] desktop:max-[1340px]:text-[16px] narrow:text-[16px] tablet:text-[16px] min-[1341px]:text-[16px] @max-[680px]:block"
                variant="white"
            >
                <TableHeader className="@max-[680px]:sr-only">
                    <TableRow>
                        <TableHead className={`${CELL} w-[38%]!`} scope="col">
                            {name}
                        </TableHead>
                        <TableHead className={`${CELL} w-[24%]`} scope="col">
                            {period}
                        </TableHead>
                        <TableHead className={CELL} scope="col">
                            {purpose}
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody className="@max-[680px]:block">
                    {stored.map((value) => (
                        <TableRow
                            className="even:bg-primary-50 @max-[680px]:block @max-[680px]:px-3 @max-[680px]:py-2.75"
                            key={value.name}
                        >
                            <TableHead
                                className={`${CELL} @max-[680px]:block @max-[680px]:w-auto!`}
                                scope="row"
                            >
                                {value.name}
                            </TableHead>
                            <StoredCell label={period} text={value.period} />
                            <StoredCell label={purpose} text={value.purpose} />
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}

type CellProps = {
    readonly label: string;
    readonly text: string;
};

function StoredCell({ label, text }: CellProps) {
    return (
        <TableCell className={`${CELL} ${STACKED_CELL}`}>
            <span aria-hidden className="hidden font-bold @max-[680px]:inline">
                {label}
            </span>
            <span>{text}</span>
        </TableCell>
    );
}
