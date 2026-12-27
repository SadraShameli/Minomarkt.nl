import {
    ItemList,
    Legend,
    SectionTitle,
    SizeHeader,
} from '~/features/menu-designs/kit/items/index';
import { sizeColumns } from '~/features/menu-designs/menu/menu-item';
import type { Section } from '~/features/menu-designs/menu/sections';

interface FrontSectionProps {
    readonly section: Section;
}

export function FrontSection({
    section: { category, items },
}: FrontSectionProps) {
    const columns = sizeColumns(items);

    return (
        <section className="flex flex-col [--kit-title-size:18px]">
            <SizeHeader columns={columns}>
                <SectionTitle staysOnLine title={category.name} />
            </SizeHeader>
            <ItemList columns={columns} items={items} />
        </section>
    );
}

export function RaisedSection({
    section: { category, items },
}: FrontSectionProps) {
    const columns = sizeColumns(items);
    const half = Math.ceil(items.length / 2);

    return (
        <section className="mx-[-16px] flex flex-col gap-[calc(6px*var(--kit-fit,1))] rounded-[16px] bg-kit-raised px-[16px] pt-[10px] pb-[8px] [--kit-title-size:22px]">
            <SectionTitle
                aside={<Legend />}
                hasLine
                title={category.name}
            />
            <div className="grid grid-cols-2 items-start gap-x-[32px]">
                {[items.slice(0, half), items.slice(half)].map(
                    (shown, place) => (
                        <div className="flex min-w-0 flex-col" key={place}>
                            {columns.length > 0 && (
                                <SizeHeader columns={columns} hasLine />
                            )}
                            <ItemList columns={columns} items={shown} />
                        </div>
                    ),
                )}
            </div>
        </section>
    );
}
