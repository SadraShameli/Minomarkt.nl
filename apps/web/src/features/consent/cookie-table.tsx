import type { CartDays } from '@minomarkt/shared/cart-days';
import { useTranslations } from 'next-intl';

import { FOLD_PART_MARK } from '~/components/motion/fold-part';
import { FoldCard, FoldCards } from '~/components/page/fold-cards';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '~/components/ui/table';
import { cartPeriod } from '~/lib/cart-period';
import { cn } from '~/lib/utils';

import {
    AS_LONG_AS_THE_CART,
    type ConsentService,
    SERVICES,
    type StoredValue,
} from './services';

const PART = { [FOLD_PART_MARK]: '' };
const HEADING =
    'mt-space-18-22 mb-1.5 text-16-18 leading-[1.3] font-bold max-desktop:px-1.5';
const CELL =
    'h-auto p-3 px-2.5 align-top leading-[1.35] whitespace-normal wrap-anywhere first:w-auto first:ps-4.5 last:pe-2.5 last:ps-2.5 desktop:h-auto desktop:px-2.5 desktop:py-3 desktop:first:ps-4.5 desktop:last:pe-2.5 narrow:first:ps-4.5 tablet:first:w-auto low:h-auto lowest:h-auto @max-[680px]:p-0! lowest:narrow:h-auto';
const STACKED_CELL =
    '@max-[680px]:mt-1 @max-[680px]:grid @max-[680px]:w-auto @max-[680px]:grid-cols-[122px_minmax(0,1fr)] @max-[680px]:gap-2';

type DaysProps = { readonly cartDays: CartDays };

export function CookieTable({ cartDays }: DaysProps) {
    return (
        <FoldCards data-not-typeset="">
            {SERVICES.map((service) => (
                <ServiceFold
                    cartDays={cartDays}
                    key={service.id}
                    service={service}
                />
            ))}
        </FoldCards>
    );
}

function ServiceFold({
    cartDays,
    service,
}: DaysProps & { readonly service: ConsentService }) {
    const consent = useTranslations('consent');
    const t = useTranslations('pages.cookies');
    const { id, kind, sharedWith, stored } = service;

    return (
        <FoldCard
            contentClassName="px-2.75"
            name={t(`services.${id}.name`)}
            note={consent(`kinds.${kind}.title`)}
            value={id}
        >
            <h4 className={cn(HEADING, 'mt-0')} {...PART}>
                {t('head.use')}
            </h4>
            <p className="max-desktop:px-1.5" {...PART}>
                {t(`services.${id}.use`)}
            </p>
            <h4 className={HEADING} {...PART}>
                {t('head.sharing')}
            </h4>
            <p className="max-desktop:px-1.5" {...PART}>
                {sharedWith === null
                    ? t('notShared')
                    : t('sharedWith', { company: sharedWith })}
            </p>
            <h4 className={HEADING} {...PART}>
                {t('head.title')}
            </h4>
            {stored.length === 0 ? (
                <p className="max-desktop:px-1.5" {...PART}>
                    {t('nothingStored')}
                </p>
            ) : (
                <StoredTable cartDays={cartDays} stored={stored} />
            )}
        </FoldCard>
    );
}

function StoredTable({
    cartDays,
    stored,
}: DaysProps & { readonly stored: readonly StoredValue[] }) {
    const common = useTranslations('common');
    const t = useTranslations('pages.cookies');
    const period = t('head.period');
    const purpose = t('head.purpose');

    return (
        <div {...PART}>
            <Table
                className="table-fixed text-[16px] desktop:text-[16px] desktop:max-[1340px]:text-[16px] min-[1341px]:text-[16px] @max-[680px]:block narrow:text-[16px] tablet:text-[16px]"
                variant="white"
            >
                <TableHeader className="@max-[680px]:sr-only">
                    <TableRow>
                        <TableHead className={`${CELL} w-[38%]!`} scope="col">
                            {t('head.name')}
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
                                <bdi dir="ltr">{value.name}</bdi>
                            </TableHead>
                            <StoredCell
                                label={period}
                                text={
                                    value.period === AS_LONG_AS_THE_CART
                                        ? cartPeriod(cartDays, common)
                                        : t(`periods.${value.period}`)
                                }
                            />
                            <StoredCell
                                label={purpose}
                                text={t(`purposes.${value.purpose}`)}
                            />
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
