import { FormKind } from '@minomarkt/shared/values/requests';
import * as z from 'zod';

import { Card } from '~/components/ui/card';
import { PAGE_LINKS, PageLink } from '~/content/utilities/page-link-list';
import { NewsletterForm, RequestForm } from '~/features/requests';
import { readPageLinks } from '~/server/content/page-links';
import { Words } from '~/views/parts/block-values';
import type { BlockProps } from '~/views/types';

const Values = z.object({
    form: z.enum(FormKind).nullish(),
    text: Words,
    title: Words,
});

const UNNAMED = 'form';

export async function readPrivacyUrl(): Promise<string> {
    const { privacy } = await readPageLinks();
    return privacy?.address ?? `/${PAGE_LINKS[PageLink.Privacy].usualAddress}/`;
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

export function Form({ block }: BlockProps) {
    const { form, text, title } = Values.parse(block);
    if (!form) {
        return null;
    }

    return (
        <div>
            {title && (
                <h2 className="mb-space-14-16 text-[calc(clamp(30px,3.3vw,48px)*var(--title-scale))] leading-none font-extrabold tracking-[-0.03em] text-balance">
                    {title}
                </h2>
            )}
            {text && (
                <p className="mb-space-20-24 max-w-[38em] text-pretty whitespace-pre-line">
                    {text}
                </p>
            )}
            <FormCard form={form} title={title} />
        </div>
    );
}
