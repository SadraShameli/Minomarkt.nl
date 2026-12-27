import type { SearchPage } from '@minomarkt/shared/shapes/search';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { Item, ItemContent } from '~/components/ui/item';
import { unbroken } from '~/lib/unbroken';

const EXCERPT_WORDS = 24;

function excerptOf({ summary, text }: SearchPage): string {
    if (summary !== '') {
        return summary;
    }
    const words = text.split(/\s+/).filter(Boolean);
    const start = words.slice(0, EXCERPT_WORDS).join(' ');
    return words.length > EXCERPT_WORDS ? `${start}…` : start;
}

export function SearchPages({
    pages,
}: {
    readonly pages: readonly SearchPage[];
}) {
    return (
        <ul className="grid grid-cols-1 gap-x-space-16-20 gap-y-space-11-12 desktop:grid-cols-2">
            {pages.map((page) => {
                const excerpt = excerptOf(page);
                return (
                    <Enter
                        effect={EntranceEffect.Card}
                        key={page.id}
                        render={<li />}
                    >
                        <Item
                            className="relative block h-full rounded-corner-24-28 bg-primary-100 px-4 pt-3 pb-4 in-data-[tone=light]:bg-white desktop:px-7 desktop:pt-5 desktop:pb-6"
                            variant="muted"
                        >
                            <ItemContent className="block">
                                <h3 className="text-18-20 leading-[1.1] font-extrabold tracking-[-0.02em] desktop:text-[26px]">
                                    <ArrowLink
                                        className="text-[1em] font-extrabold outline-none after:absolute after:inset-0 after:rounded-corner-24-28 focus-visible:after:outline-3 focus-visible:after:outline-offset-3 focus-visible:after:outline-primary-700"
                                        link={{
                                            title: page.title,
                                            url: page.address,
                                        }}
                                    />
                                </h3>
                                {excerpt !== '' && (
                                    <p className="text-16-17 leading-[1.4] text-pretty">
                                        {unbroken(excerpt)}
                                    </p>
                                )}
                            </ItemContent>
                        </Item>
                    </Enter>
                );
            })}
        </ul>
    );
}
