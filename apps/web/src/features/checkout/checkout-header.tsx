import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getTranslations } from 'next-intl/server';

import { Photo } from '~/components/photo/photo';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { readSettings } from '~/server/shop';

import { CheckoutSteps } from './checkout-steps';

const SITE_NAME = 'Minomarkt';
const LOGO_SIZES = '(max-width: 50em) 91px, 110px';

export async function CheckoutHeader() {
    const [settings, t] = await Promise.all([
        readSettings(),
        getTranslations('frame'),
    ]);
    const logo = isProblem(settings) ? null : settings.company.logo;

    return (
        <header className="fixed inset-x-3 top-2.5 z-70 text-primary-950 desktop:inset-x-[max(16px,calc((100vw-1400px)/2))] desktop:top-4 print:hidden">
            <div className="flex h-14 items-center rounded-pill bg-white ps-4 pe-1.5 shadow-float desktop:h-19 desktop:gap-1.5 desktop:ps-6.5 desktop:pe-3 large-text:h-auto large-text:min-h-14">
                <Link
                    aria-label={t('home', { shop: SITE_NAME })}
                    className="tap-target me-auto shrink-0"
                    href={routes.home}
                    prefetch={false}
                >
                    {logo === null ? (
                        <span className="text-20-22 font-extrabold tracking-[-0.02em]">
                            {SITE_NAME}
                        </span>
                    ) : (
                        <span className="relative block h-9.5 min-w-15 max-[349px]:h-7 desktop:h-11.5">
                            <Photo
                                className="h-full w-auto max-w-none"
                                isFirst
                                photo={{ ...logo, alternativeText: '' }}
                                sizes={LOGO_SIZES}
                            />
                        </span>
                    )}
                </Link>
                <CheckoutSteps />
            </div>
        </header>
    );
}
