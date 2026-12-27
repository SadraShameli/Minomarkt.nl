import {
    DEFAULT_LOCALE,
    directionOf,
    type Locale,
} from '@minomarkt/shared/values/locale';
import type { ReactNode } from 'react';

import type { ShopDetails } from '../define.ts';
import {
    type Changed,
    type ContentRow,
    type DishRow,
    type MailOrder,
    type OrderContent,
    orderContent,
    type PackageRow,
    type Row,
} from '../lib/order-content.ts';
import { orderNumber } from '../lib/order-number.ts';
import { Edge, paddingAt, sideOf } from '../lib/sides.ts';
import { textIn } from '../lib/text-in.ts';
import {
    DishPhoto,
    Facts,
    LETTERS,
    LINE,
    ON_CARD,
    QUIET,
    Quote,
    TextLink,
    Title,
} from './blocks.tsx';
import { LeftToRight, Lines } from './lines.tsx';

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

interface InShop {
    locale: Locale;
    shop: ShopDetails;
}

function Card({ locale, rows }: { locale: Locale; rows: readonly Row[] }) {
    return (
        <table
            border={0}
            cellPadding={0}
            cellSpacing={0}
            className="mb-3.5"
            dir={directionOf(locale)}
            role="presentation"
            width="100%"
        >
            <tbody>
                <tr>
                    <td className="phone:px-5 phone:pb-[18px] phone:pt-5 rounded-[24px] bg-primary-200 px-[26px] pt-6 pb-[22px] dark:bg-primary-900">
                        {rows.map(({ isLatin, label, value }, position) => (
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
                                    className={`m-0 leading-[1.25] font-extrabold ${
                                        position > 0
                                            ? 'text-[19px]'
                                            : 'text-[23px]'
                                    } ${LETTERS}`}
                                >
                                    {isLatin ? (
                                        <LeftToRight
                                            locale={locale}
                                            text={value}
                                        />
                                    ) : (
                                        <Lines text={value} />
                                    )}
                                </p>
                            </div>
                        ))}
                    </td>
                </tr>
            </tbody>
        </table>
    );
}

function DishCells({ dish, locale, shop }: InShop & { dish: DishRow }) {
    const end = sideOf(Edge.End, locale);
    const weight = dish.inPackage ? 'font-normal' : 'font-bold';
    const hasChoices = dish.choices.length > 0;
    const place = hasChoices ? 'pb-0.5 pt-3 align-bottom' : 'py-3 align-middle';
    const cell = `${place} ${DISH} ${weight}`;

    return (
        <>
            <tr>
                {dish.photo && (
                    <td
                        className={`phone:w-[54px] phone:${paddingAt(Edge.End, '2.5', locale)} w-[68px] py-3 ${paddingAt(Edge.End, '[14px]', locale)} align-middle ${LINE}`}
                        rowSpan={hasChoices ? 2 : 1}
                    >
                        <DishPhoto photo={dish.photo} shop={shop} />
                    </td>
                )}
                <td className={cell} colSpan={dish.photo ? 1 : 2}>
                    <span dir="auto">{dish.name}</span>{' '}
                </td>
                <td align={end} className={`whitespace-nowrap ${cell}`}>
                    <Pieces>
                        <WasAndNow change={dish.pieces} />
                    </Pieces>
                </td>
                <td
                    align={end}
                    className={`${paddingAt(Edge.Start, '2', locale)} ${cell}`}
                >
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
                            <div key={choice}>
                                <span dir="auto">{choice}</span>
                            </div>
                        ))}
                    </td>
                </tr>
            )}
            {dish.mailNote && (
                <tr>
                    <td colSpan={4}>
                        <p
                            className={`my-[18px] text-[18px] leading-[1.5] font-bold ${LETTERS}`}
                            dir="auto"
                        >
                            {dish.mailNote}
                        </p>
                    </td>
                </tr>
            )}
        </>
    );
}

function PackageCells({ locale, row, shop }: InShop & { row: PackageRow }) {
    const end = sideOf(Edge.End, locale);
    const saving =
        row.saving === null
            ? null
            : textIn(locale, 'order')('saving', { amount: row.saving });

    return (
        <>
            <tr>
                <td className={`${CELL} font-bold`} colSpan={2}>
                    <span dir="auto">{row.name}</span>{' '}
                    {saving && (
                        <div
                            className={`pt-0.5 text-[16px] leading-[1.25] font-normal ${QUIET}`}
                        >
                            {saving}{' '}
                        </div>
                    )}
                </td>
                <td
                    align={end}
                    className={`whitespace-nowrap ${CELL} font-bold`}
                >
                    <Pieces>1</Pieces>
                </td>
                <td
                    align={end}
                    className={`${paddingAt(Edge.Start, '2', locale)} ${CELL} font-bold`}
                >
                    {row.amount}
                </td>
            </tr>
            {row.dishes.map((dish) => (
                <DishCells
                    dish={dish}
                    key={dish.key}
                    locale={locale}
                    shop={shop}
                />
            ))}
        </>
    );
}

function RowCells({ row, ...inShop }: InShop & { row: ContentRow }) {
    return 'dishes' in row ? (
        <PackageCells {...inShop} row={row} />
    ) : (
        <DishCells {...inShop} dish={row} />
    );
}

function Dishes({
    locale,
    rows,
    shop,
}: InShop & { rows: readonly ContentRow[] }) {
    const t = textIn(locale, 'order');
    const end = sideOf(Edge.End, locale);

    return (
        <table
            aria-label={t('dishes')}
            border={0}
            cellPadding={0}
            cellSpacing={0}
            dir={directionOf(locale)}
            width="100%"
        >
            <thead>
                <tr>
                    <th
                        align={sideOf(Edge.Start, locale)}
                        className={HEAD}
                        colSpan={2}
                        scope="col"
                    >
                        {t('product')}{' '}
                    </th>
                    <th
                        align={end}
                        className={`phone:w-[50px] w-[62px] ${HEAD}`}
                        scope="col"
                    >
                        {t('pieces')}{' '}
                    </th>
                    <th
                        align={end}
                        className={`phone:w-[68px] w-[84px] ${HEAD}`}
                        scope="col"
                    >
                        {t('price')}
                    </th>
                </tr>
            </thead>
            <tbody>
                {rows.map((row) => (
                    <RowCells
                        key={row.key}
                        locale={locale}
                        row={row}
                        shop={shop}
                    />
                ))}
            </tbody>
        </table>
    );
}

function Totals({
    locale,
    rows,
}: {
    locale: Locale;
    rows: OrderContent['totals'];
}) {
    const end = sideOf(Edge.End, locale);

    return (
        <table
            aria-label={textIn(locale, 'order')('amounts')}
            border={0}
            cellPadding={0}
            cellSpacing={0}
            className="mb-[18px]"
            dir={directionOf(locale)}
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
                                align={sideOf(Edge.Start, locale)}
                                className={`${paddingAt(Edge.End, '3', locale)} align-top leading-[1.25] ${isTotal ? '' : 'font-normal'} ${LETTERS} ${look}`}
                                scope="row"
                            >
                                {label}:{' '}
                            </th>
                            <td
                                align={end}
                                className={`align-top leading-[1.25] ${isTotal ? '' : 'font-bold'} ${LETTERS} ${look}`}
                            >
                                <WasAndNow change={{ now: value, was }} />
                                {details && (
                                    <div className="pt-[9px] pb-0.5 text-[15px] font-normal">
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
    locale = DEFAULT_LOCALE,
    order,
    shop,
}: {
    locale?: Locale;
    order: MailOrder;
    shop: ShopDetails;
}) {
    const t = textIn(locale, 'order');
    const content = orderContent(order, shop, locale);

    return (
        <>
            <Title locale={locale}>{t('details')}</Title>
            {content.card.length > 0 && (
                <Card locale={locale} rows={content.card} />
            )}
            <Facts hasGap={false} locale={locale} rows={content.facts} />
            <Title
                line={t.rich('placed', {
                    date: content.placedOn,
                    link: (words) => (
                        <TextLink href={content.address}>{words}</TextLink>
                    ),
                    number: orderNumber(content.number, locale),
                })}
                locale={locale}
            >
                {t('overview')}
            </Title>
            <Dishes locale={locale} rows={content.rows} shop={shop} />
            <Totals locale={locale} rows={content.totals} />
            {content.note && <Quote title={t('note')}>{content.note}</Quote>}
        </>
    );
}
