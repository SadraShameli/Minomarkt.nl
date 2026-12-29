import { PartMessages } from '~/components/part-messages';
import { NewsletterElsewhere, NewsletterForm } from '~/features/requests';

import { readFrame } from './frame-data';
import { FaultBoundary } from './place-boundary';
import { SiteFooter } from './site-footer';

export async function PageFooter({
    isAtCheckout = false,
}: {
    readonly isAtCheckout?: boolean;
}) {
    const { footer } = await readFrame();

    return (
        <SiteFooter
            {...footer}
            newsletterForm={
                <FaultBoundary>
                    <PartMessages parts={['requests']}>
                        {isAtCheckout ? (
                            <NewsletterElsewhere />
                        ) : (
                            <NewsletterForm />
                        )}
                    </PartMessages>
                </FaultBoundary>
            }
        />
    );
}
