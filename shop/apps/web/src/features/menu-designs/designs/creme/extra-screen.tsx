import { SCREEN_FORMATS } from '../../format/screen-format';
import { Legend } from '../../kit/items';
import { type ExtraPage, ExtraSections } from '../../kit/overflow';
import { FillingPhoto } from '../../kit/photos';
import type { MenuItem } from '../../menu/menu-item';
import {
    CremeBody,
    CremeColumn,
    CremeSheet,
    SECTIONS,
} from './creme-sheet';
import type { CremeSource } from './placement';

interface ExtraScreenProps {
    readonly columns: ExtraPage['columns'];
    readonly photo: MenuItem | null;
    readonly source: CremeSource;
    readonly title: string;
}

export function ExtraScreen({
    columns,
    photo,
    source: { menu, values },
    title,
}: ExtraScreenProps) {
    const hasFreeColumn =
        columns.length < SCREEN_FORMATS.tv.extraPage.columns;

    return (
        <CremeSheet
            body={CremeBody.Columns}
            business={menu.business}
            eyebrow={values.creme_extra_eyebrow}
            title={title}
        >
            {columns.map((column, place) => (
                <CremeColumn
                    className={SECTIONS}
                    key={column[0]?.items[0]?.id ?? place}
                >
                    <ExtraSections column={column} drinksClassName="mt-0" />
                    {place === columns.length - 1 && (
                        <>
                            {!hasFreeColumn && <FillingPhoto item={photo} />}
                            <Legend isFoot />
                        </>
                    )}
                </CremeColumn>
            ))}
            {hasFreeColumn && photo && (
                <div className="flex min-h-0 min-w-0 flex-col overflow-hidden">
                    <FillingPhoto item={photo} />
                </div>
            )}
        </CremeSheet>
    );
}
