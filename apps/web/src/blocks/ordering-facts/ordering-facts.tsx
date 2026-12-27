import { getLocale, getTranslations } from 'next-intl/server';
import * as z from 'zod';

import { PlainLink } from '~/components/page/plain-link';
import { unbroken } from '~/lib/unbroken';
import { readSettings } from '~/server/shop';
import { Words } from '~/views/parts/block-values';
import { answerOrNull } from '~/views/parts/shop-answer';
import type { BlockProps } from '~/views/types';

import { orderingFacts } from './facts-from-settings';

const Values = z.object({ title: Words });

export async function OrderingFacts({ block }: BlockProps) {
    const [answer, common, locale, t] = await Promise.all([
        readSettings(),
        getTranslations('common'),
        getLocale(),
        getTranslations('pages.facts'),
    ]);
    const settings = answerOrNull(answer);
    if (settings === null) {
        return null;
    }
    const { title } = Values.parse(block);

    return (
        <div className="@container">
            <div className="rounded-xl bg-primary-50 p-space-20-24 lg:p-space-26-32">
                {title && (
                    <h2 className="mb-space-14-16 text-20-22 leading-[1.1] font-extrabold tracking-[-0.3px]">
                        {unbroken(title)}
                    </h2>
                )}
                <dl>
                    {orderingFacts(settings, { common, locale, t }).map(
                        ({ label, link, text }) => (
                        <div
                            className="grid grid-cols-[minmax(0,1fr)] gap-x-space-20-24 gap-y-1 border-b border-dark-100 py-space-11-12 last:border-b-0 @min-[520px]:grid-cols-[var(--spacing-size-138-160)_minmax(0,1fr)]"
                            key={label}
                        >
                            <dt className="font-semibold">{label}</dt>
                            <dd>
                                {link ? (
                                    <PlainLink dir="ltr" href={link.url}>
                                        <span className="link-line-always">
                                            {link.title}
                                        </span>
                                    </PlainLink>
                                ) : (
                                    unbroken(text)
                                )}
                            </dd>
                        </div>
                        ),
                    )}
                </dl>
            </div>
        </div>
    );
}
