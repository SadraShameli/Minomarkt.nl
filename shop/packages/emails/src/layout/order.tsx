import type { ReactNode } from 'react';

import type { ShopDetails } from '../define.ts';
import {
    type Changed,
    type ContentRow,
    type DishRow,
    type MailOrder,
    orderContent,
    type OrderContent,
    type PackageRow,
    type Row,
} from '../lib/order-content.ts';
import {
    DishPhoto,
    Facts,
    LETTERS,
    LINE,
    Lines,
    ON_CARD,
    QUIET,
    Quote,
    TextLink,
    Title,
} from './blocks.tsx';

const DISH = `text-[18px] leading-[1.25] ${LETTERS} ${LINE}`;
const CELL = `py-3 align-middle ${DISH}`;
const HEAD = `pb-2.5 text-[16px] font-normal leading-[1.25] ${QUIET}`;

function WasAndNow({ change }: { change: Changed }) {
    return (
        <>
            {change.was && (
                <>
                    <del>{change.was}</del>{' '}
                </>
            )}
            {change.now}
        </>
    );
}

function Pieces({ children }: { children: ReactNode }) {
    return <>×{children} </>;
}

function Card({ rows }: { rows: readonly Row[] }) {
    return (
        <table
            border={0}
            cellPadding={0}
            cellSpacing={0}
            className="mb-3.5"
            role="presentation"
            width="100%"
        >
            <tbody>
                <tr>
                    <td className="rounded-[24px] bg-primary-200 px-[26px] pb-[22px] pt-6 phone:px-5 phone:pb-[18px] phone:pt-5 dark:bg-primary-900">
                        {rows.map(({ label, value }, position) => (
                            <div
                                className={position > 0 ? 'pt-[18px]' : 'pt-0'}
                                key={label}
                            >
                                <p
                                    className={`m-0 mb-1 text-[16px] leading-[1.35] ${ON_CARD}`}
                                >
                                    {label}:
                                </p>
                                <p
                                    className={`m-0 font-extrabold leading-[1.25] ${
                                        position > 0
                                            ? 'text-[19px]'
                                            : 'text-[23px]'
                                    } ${LETTERS}`}
                                >
                                    <Lines text={value} />
                                </p>
                            </div>
                        ))}
                    </td>
                </tr>
            </tbody>
        </table>
    );
}

function DishCells({ dish, shop }: { dish: DishRow; shop: ShopDetails }) {
    const weight = dish.inPackage ? 'font-normal' : 'font-bold';
    const hasChoices = dish.choices.length > 0;
    const place = hasChoices
        ? 'pb-0.5 pt-3 align-bottom'
        : 'py-3 align-middle';
    const cell = `${place} ${DISH} ${weight}`;

    return (
        <>
            <tr>
                {dish.photo && (
                    <td
                        className={`w-[68px] py-3 pr-[14px] align-middle phone:w-[54px] phone:pr-2.5 ${LINE}`}
                        rowSpan={hasChoices ? 2 : 1}
                    >
                        <DishPhoto photo={dish.photo} shop={shop} />
                    </td>
                )}
                <td className={cell} colSpan={dish.photo ? 1 : 2}>
                    {dish.name}{' '}
                </td>
                <td align="right" className={`whitespace-nowrap ${cell}`}>
                    <Pieces>
                        <WasAndNow change={dish.pieces} />
                    </Pieces>
                </td>
                <td align="right" className={`pl-2 ${cell}`}>
                    {dish.amount}
                </td>
            </tr>
            {hasChoices && (
                <tr>
                    <td
                        className={`pb-3 align-top text-[16px] leading-[1.25] ${QUIET}`}
                        colSpan={dish.photo ? 3 : 4}
                    >
                        {dish.choices.map((choice) => (
                            <div key={choice}>{choice}</div>
                        ))}
                    </td>
                </tr>
            )}
            {dish.mailNote && (
                <tr>
                    <td colSpan={4}>
                        <p
                            className={`my-[18px] text-[18px] font-bold leading-[1.5] ${LETTERS}`}
                        >
                            {dish.mailNote}
                        </p>
                    </td>
                </tr>
            )}
        </>
    );
}

function PackageCells({ row, shop }: { row: PackageRow; shop: ShopDetails }) {
    return (
        <>
            <tr>
                <td className={`${CELL} font-bold`} colSpan={2}>
                    {row.name}{' '}
                    {row.saving && (
                        <div
                            className={`pt-0.5 text-[16px] font-normal leading-[1.25] ${QUIET}`}
                        >
                            Je bespaart {row.saving}{' '}
                        </div>
                    )}
                </td>
                <td
                    align="right"
                    className={`whitespace-nowrap ${CELL} font-bold`}
                >
                    <Pieces>1</Pieces>
                </td>
                <td align="right" className={`pl-2 ${CELL} font-bold`}>
                    {row.amount}
                </td>
            </tr>
            {row.dishes.map((dish) => (
                <DishCells dish={dish} key={dish.key} shop={shop} />
            ))}
        </>
    );
}

function RowCells({ row, shop }: { row: ContentRow; shop: ShopDetails }) {
    return 'dishes' in row ? (
        <PackageCells row={row} shop={shop} />
    ) : (
        <DishCells dish={row} shop={shop} />
    );
}

function Dishes({
    rows,
    shop,
}: {
    rows: readonly ContentRow[];
    shop: ShopDetails;
}) {
    return (
        <table
            aria-label="Gerechten"
            border={0}
            cellPadding={0}
            cellSpacing={0}
            width="100%"
        >
            <thead>
                <tr>
                    <th align="left" className={HEAD} colSpan={2} scope="col">
                        Product{' '}
                    </th>
                    <th
                        align="right"
                        className={`w-[62px] phone:w-[50px] ${HEAD}`}
                        scope="col"
                    >
                        Aantal{' '}
                    </th>
                    <th
                        align="right"
                        className={`w-[84px] phone:w-[68px] ${HEAD}`}
                        scope="col"
                    >
                        Prijs
                    </th>
                </tr>
            </thead>
            <tbody>
                {rows.map((row) => (
                    <RowCells key={row.key} row={row} shop={shop} />
                ))}
            </tbody>
        </table>
    );
}

function Totals({ rows }: { rows: OrderContent['totals'] }) {
    return (
        <table
            aria-label="Bedragen"
            border={0}
            cellPadding={0}
            cellSpacing={0}
            className="mb-[18px]"
            width="100%"
        >
            <tbody>
                {rows.map(({ details, isTotal, label, value, was }) => {
                    const look = isTotal
                        ? 'py-3.5 text-[24px] font-extrabold border-0 border-t-2 border-solid border-primary-950 dark:border-primary-800'
                        : `py-[9px] text-[17px] ${LINE}`;

                    return (
                        <tr key={label}>
                            <th
                                align="left"
                                className={`pr-3 align-top leading-[1.25] ${isTotal ? '' : 'font-normal'} ${LETTERS} ${look}`}
                                scope="row"
                            >
                                {label}:{' '}
                            </th>
                            <td
                                align="right"
                                className={`align-top leading-[1.25] ${isTotal ? '' : 'font-bold'} ${LETTERS} ${look}`}
                            >
                                <WasAndNow change={{ now: value, was }} />
                                {details && (
                                    <div className="pb-0.5 pt-[9px] text-[15px] font-normal">
                                        {details}
                                    </div>
                                )}
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}

export function Order({
    order,
    shop,
}: {
    order: MailOrder;
    shop: ShopDetails;
}) {
    const content = orderContent(order, shop);

    return (
        <>
            <Title>Afhaal- en bestelgegevens</Title>
            {content.card.length > 0 && <Card rows={content.card} />}
            <Facts hasGap={false} rows={content.facts} />
            <Title
                line={
                    <>
                        <TextLink href={content.address}>
                            Bestelling #{content.number}
                        </TextLink>{' '}
                        ({content.placedOn})
                    </>
                }
            >
                Overzicht van de bestelling
            </Title>
            <Dishes rows={content.rows} shop={shop} />
            <Totals rows={content.totals} />
            {content.note && (
                <Quote title="Opmerking van de klant">{content.note}</Quote>
            )}
        </>
    );
}
