import { NewsletterForm } from '~/features/requests';

import { readFrame } from './frame-data';
import { FaultBoundary } from './place-boundary';
import { SiteFooter } from './site-footer';

export async function PageFooter() {
    const { footer } = await readFrame();

    return (
        <SiteFooter
            {...footer}
            newsletterForm={
                <FaultBoundary>
                    <NewsletterForm />
                </FaultBoundary>
            }
        />
    );
}
