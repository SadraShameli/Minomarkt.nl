import { FormKind } from '@minomarkt/shared/values/requests';

import { Card } from '~/components/ui/card';
import { PAGE_LINKS, PageLink } from '~/content/page-link-list';
import { NewsletterForm, RequestForm } from '~/features/requests';
import { readPageLinks } from '~/server/content';

import { Portions, type PortionsBlock, readPortions } from './portions';

export interface FormBlock extends PortionsBlock {
    readonly anchor?: string | null;
    readonly form?: FormKind | null;
    readonly text?: string | null;
    readonly title?: string | null;
}

const UNNAMED = 'form';

export async function readPrivacyUrl(): Promise<string> {
    const { privacy } = await readPageLinks();
    return (
        privacy?.address ?? `/${PAGE_LINKS[PageLink.Privacy].usualAddress}/`
    );
}

export async function Form({ block }: { readonly block: FormBlock }) {
    const { form, text, title } = block;
    if (!form) {
        return null;
    }
    const [amounts, privacyUrl] = await Promise.all([
        readPortions(block),
        readPrivacyUrl(),
    ]);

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
                {form === FormKind.Newsletter ? (
                    <Card>
                        <NewsletterForm />
                    </Card>
                ) : (
                    <RequestForm
                        form={form}
                        privacyUrl={privacyUrl}
                        title={title || UNNAMED}
                    />
                )}
            </div>
        </div>
    );
}
