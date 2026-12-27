import { SLOTS } from '~/app/(site)/slots';

import { readFrame } from './frame-data';
import { FaultBoundary } from './place-boundary';
import { SiteFooter } from './site-footer';

export async function PageFooter() {
    const { footer } = await readFrame();
    const { newsletterForm: NewsletterForm } = SLOTS;

    return (
        <SiteFooter
            {...footer}
            newsletterForm={
                NewsletterForm && (
                    <FaultBoundary>
                        <NewsletterForm />
                    </FaultBoundary>
                )
            }
        />
    );
}
