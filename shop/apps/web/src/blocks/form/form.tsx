import { FormKind } from '@minomarkt/shared/values/requests';
import * as z from 'zod';

import { Card } from '~/components/ui/card';
import { PAGE_LINKS, PageLink } from '~/content/page-link-list';
import { NewsletterForm, RequestForm } from '~/features/requests';
import { readPageLinks } from '~/server/content';
import { Words } from '~/views/parts/block-values';
import type { BlockProps } from '~/views/types';

import { Portions, readPortions } from './portions';

export const FormValues = z.object({
    amountsArticle: z
        .object({
            address: z.string().nullable(),
            id: z.string(),
            name: z.string(),
        })
        .nullish(),
    amountsTitle: Words,
    form: z.enum(FormKind).nullish(),
    portions: z
        .array(
            z.object({
                advice: Words,
                dish: z.string().nullish(),
                name: z.string(),
            }),
        )
        .nullish(),
    text: Words,
    title: Words,
});

const UNNAMED = 'form';

export async function readPrivacyUrl(): Promise<string> {
    const { privacy } = await readPageLinks();
    return (
        privacy?.address ?? `/${PAGE_LINKS[PageLink.Privacy].usualAddress}/`
    );
}

export async function FormCard({
    form,
    title,
}: {
    readonly form: FormKind;
    readonly title: string;
}) {
    return form === FormKind.Newsletter ? (
        <Card>
            <NewsletterForm />
        </Card>
    ) : (
        <RequestForm
            form={form}
            privacyUrl={await readPrivacyUrl()}
            title={title || UNNAMED}
        />
    );
}

export async function Form({ block }: BlockProps) {
    const values = FormValues.parse(block);
    const { form, text, title } = values;
    if (!form) {
        return null;
    }
    const amounts = await readPortions(values);

    return (
        <div className="grid gap-space-48">
            {amounts && <Portions {...amounts} />}
            <div>
                {title && (
                    <h2 className="mb-space-16 text-[calc(clamp(30px,3.3vw,48px)*var(--title-scale))] leading-none font-extrabold tracking-[-0.03em] text-balance">
                        {title}
                    </h2>
                )}
                {text && (
                    <p className="mb-space-24 max-w-[38em] text-pretty whitespace-pre-line">
                        {text}
                    </p>
                )}
                <FormCard form={form} title={title} />
            </div>
        </div>
    );
}
