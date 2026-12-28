import type { Photo as PhotoShape } from '@minomarkt/shared/shapes/catalogue';
import {
    type CompanyForSite,
    SocialIcon,
} from '@minomarkt/shared/shapes/site-settings';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ComponentProps, CSSProperties, ReactNode } from 'react';

import { BrandIcon } from '~/components/icons';
import { ArrowLink, linkTarget } from '~/components/page/arrow-link';
import { phoneInGroups } from '~/components/page/contact-details';
import { OpeningStatus } from '~/components/page/opening-status';
import { LAST_PANEL_COLOR } from '~/components/page/panels';
import { PlainLink } from '~/components/page/plain-link';
import { Photo } from '~/components/photo/photo';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import type { LinkView } from '~/server/content-view';
import type { LogoView } from '~/server/content/quotes-and-logos';

import {
    FooterGroup,
    FooterLine,
    FooterLogo,
    KeyboardRoom,
} from './footer-parts';
import { LanguagePicker } from './language-picker';
import { isFilledLogo } from './partner-logo';
import { ShownYear } from './shown-year';

export interface FooterNewsletter {
    readonly text: string;
    readonly title: string;
}

export interface SiteFooterProps {
    readonly company: CompanyForSite | null;
    readonly hours: null | Pick<
        ComponentProps<typeof OpeningStatus>,
        'days' | 'now' | 'otherDays'
    >;
    readonly largeLogo: null | PhotoShape;
    readonly legalLinks: readonly LinkView[];
    readonly links: readonly LinkView[];
    readonly newsletter: FooterNewsletter | null;
    readonly newsletterForm: ReactNode;
    readonly partners: readonly LogoView[];
    readonly routeAddress: null | string;
    readonly shopName: string;
    readonly showsSocials: boolean;
    readonly year: string;
}

interface FooterStyle extends CSSProperties {
    readonly '--footer-rows': number;
}

const NEW_TAB = { rel: 'noopener', target: '_blank' } as const;
const CONTACT_LINK =
    'tap-target flex min-h-8 w-max items-center desktop:block desktop:min-h-0';
const ADDRESS =
    'text-[15px] leading-8 not-italic max-[380px]:text-[14px] desktop:text-[19px] desktop:leading-[1.45] narrow:text-[17px]';
const ACROSS = 'col-span-full flex items-center justify-between desktop:block';
const TILE = 'h-size-44-48 overflow-clip rounded-corner-10-12 bg-white';

function FooterTitle({ children, className, ...props }: ComponentProps<'h2'>) {
    return (
        <h2
            className={cn(
                'mb-1.5 text-16-17 leading-[1.3] font-bold text-primary-800 desktop:mb-3',
                className,
            )}
            {...props}
        >
            {children}
        </h2>
    );
}

function pageLinkOf({ address, newTab, text }: LinkView) {
    return { opensNewTab: newTab, title: text, url: address };
}

function FooterLinks({ links }: Pick<SiteFooterProps, 'links'>) {
    const t = useTranslations('frame.footer');
    if (links.length === 0) {
        return null;
    }

    const rows: FooterStyle = {
        '--footer-rows': Math.ceil(links.length / 2),
    };

    return (
        <nav
            aria-label={t('navigation')}
            className="col-span-full max-[349px]:grid max-[349px]:grid-cols-subgrid desktop:col-span-1 desktop:row-span-2"
        >
            <FooterGroup
                className="group/links grid grid-flow-col grid-cols-2 grid-rows-[repeat(var(--footer-rows),auto)] gap-x-3.5 gap-y-1.5 max-[380px]:gap-x-2 max-[349px]:col-span-full max-[349px]:grid-cols-subgrid desktop:grid-cols-[var(--footer-column)_max-content] desktop:gap-x-0 desktop:gap-y-[clamp(8px,2.6svh,28px)] desktop:max-navigation:grid-flow-row desktop:max-navigation:grid-cols-[max-content] desktop:max-navigation:grid-rows-none desktop:max-navigation:gap-y-[clamp(8px,1.6svh,14px)] large-text:grid-flow-row large-text:grid-cols-1 large-text:grid-rows-none"
                render={<ul />}
                style={rows}
            >
                {links.map((link) => (
                    <li key={`${link.address} ${link.text}`}>
                        <ArrowLink
                            className="gap-[0.32em] text-[21px] leading-[1.2] font-extrabold tracking-[-0.02em] transition-opacity duration-250 group-has-[a:hover]/links:not-hover:opacity-45 max-[380px]:text-[19px] max-[349px]:text-[17px] desktop:min-h-0 desktop:text-(length:--footer-links-size) desktop:max-navigation:text-[24px] [&>svg]:size-[0.72em]!"
                            link={pageLinkOf(link)}
                        />
                    </li>
                ))}
            </FooterGroup>
        </nav>
    );
}

function Visit({
    address,
    hours,
    routeAddress,
}: Pick<CompanyForSite, 'address'> &
    Pick<SiteFooterProps, 'hours' | 'routeAddress'>) {
    const t = useTranslations('frame.footer');
    const { city, postcode, street } = address;
    if (street === '') {
        return null;
    }

    return (
        <FooterGroup className={ADDRESS} render={<address />}>
            <FooterTitle>{t('visit')}</FooterTitle>
            <p>
                {unbroken(street)}
                <br />
                <span dir="ltr">
                    {postcode} {city}
                </span>
            </p>
            {hours && (
                <OpeningStatus
                    className="block py-1.5 ps-0 font-[inherit] text-[length:inherit] leading-[1.3] before:hidden *:first:block desktop:py-1 desktop:text-[length:inherit]"
                    {...hours}
                />
            )}
            {routeAddress && (
                <ArrowLink
                    className={cn(
                        CONTACT_LINK,
                        'gap-[0.5em] font-[inherit] text-[length:inherit] leading-[inherit] desktop:mt-1 desktop:flex',
                    )}
                    link={{
                        opensNewTab: true,
                        title: t('route'),
                        url: routeAddress,
                    }}
                />
            )}
        </FooterGroup>
    );
}

function Contact({ company }: { readonly company: CompanyForSite }) {
    const t = useTranslations('frame');
    const { email, phone } = company;

    return (
        <FooterGroup className={ADDRESS} render={<address />}>
            <FooterTitle>{t('contact')}</FooterTitle>
            {phone && (
                <a className={CONTACT_LINK} href={`tel:${phone}`}>
                    <span className="link-line" dir="ltr">
                        {phoneInGroups(phone)}
                    </span>
                </a>
            )}
            {email && (
                <a className={CONTACT_LINK} href={`mailto:${email}`}>
                    <span className="link-line" dir="ltr">
                        {email}
                    </span>
                </a>
            )}
        </FooterGroup>
    );
}

function SocialSign({ icon }: { readonly icon: null | SocialIcon }) {
    if (icon === null) {
        return <ArrowUpRight />;
    }
    return icon === SocialIcon.Map ? <MapPin /> : <BrandIcon name={icon} />;
}

function Socials({ socials }: Pick<CompanyForSite, 'socials'>) {
    const t = useTranslations('frame.footer');
    if (socials.length === 0) {
        return null;
    }

    return (
        <FooterGroup
            className={cn(
                ACROSS,
                '-mb-3 desktop:col-start-2 desktop:col-end-3 desktop:mb-0',
            )}
        >
            <FooterTitle className="max-desktop:mb-0">
                {t('follow')}
            </FooterTitle>
            <div className="flex flex-wrap justify-end gap-2 desktop:justify-start">
                {socials.map(({ icon, name, url }) => (
                    <a
                        aria-label={name}
                        className="group/social grid size-size-44-48 place-items-center rounded-pill bg-primary-950 text-white transition-[background-color] duration-250 hover:bg-primary-700 focus-visible:rounded-pill [&>svg]:size-size-20-22 [&>svg]:transition-[rotate,scale] [&>svg]:duration-450 [&>svg]:ease-soft motion-safe:hover:[&>svg]:scale-120 motion-safe:hover:[&>svg]:-rotate-10"
                        href={url}
                        key={url}
                        {...NEW_TAB}
                    >
                        <SocialSign icon={icon} />
                    </a>
                ))}
            </div>
        </FooterGroup>
    );
}

function Partners({ partners }: Pick<SiteFooterProps, 'partners'>) {
    const t = useTranslations('frame.footer');
    if (partners.length === 0) {
        return null;
    }

    return (
        <FooterGroup
            className={cn(ACROSS, 'desktop:col-start-3 desktop:col-end-4')}
        >
            <FooterTitle className="max-desktop:mb-0">
                {t('partners')}
            </FooterTitle>
            <div className="flex gap-2">
                {partners.map(({ id, link, name, picture }) => {
                    const isFilled = isFilledLogo(name);
                    const logo = picture && (
                        <Photo
                            className={cn(
                                'block w-auto max-w-none',
                                isFilled ? 'h-size-44-48' : 'h-size-20-22',
                                'transition-[scale] duration-450 ease-soft motion-safe:group-hover/partner:scale-108',
                            )}
                            photo={{ ...picture, alternativeText: name }}
                            sizes="160px"
                        />
                    );
                    const look = cn(
                        TILE,
                        'group/partner flex items-center',
                        !isFilled && 'px-space-11-12',
                    );

                    return link?.address ? (
                        <a
                            className={look}
                            href={link.address}
                            key={id}
                            {...NEW_TAB}
                        >
                            {logo}
                        </a>
                    ) : (
                        <span className={look} key={id}>
                            {logo}
                        </span>
                    );
                })}
            </div>
        </FooterGroup>
    );
}

function Newsletter({
    form,
    text,
    title,
}: FooterNewsletter & { readonly form: ReactNode }) {
    return (
        <FooterGroup
            className="col-start-1 row-start-6 desktop:col-span-2 desktop:col-start-2 desktop:w-0 desktop:min-w-full"
            id="footer-newsletter"
        >
            {title && (
                <h2 className="text-[22px] leading-[1.3] font-bold">{title}</h2>
            )}
            {text && (
                <p className="mt-1 text-16-17 text-balance whitespace-pre-line text-primary-900 desktop:mt-0.5">
                    {text}
                </p>
            )}
            <div className="mt-4 desktop:mt-4.5">{form}</div>
        </FooterGroup>
    );
}

function Legal({
    legalLinks,
    shopName,
    year,
}: Pick<SiteFooterProps, 'legalLinks' | 'shopName' | 'year'>) {
    return (
        <FooterGroup className="order-1 flex flex-wrap items-start justify-between gap-x-4 desktop:col-start-2 desktop:row-start-1 desktop:justify-start desktop:gap-x-10 desktop:max-[900px]:col-start-auto desktop:max-[900px]:row-start-auto">
            <div className="grid grid-cols-[repeat(2,max-content)] gap-x-[11px] text-[15px] max-[380px]:text-[14px] desktop:flex desktop:flex-col desktop:items-start desktop:gap-2.5 desktop:text-[17px] desktop:whitespace-nowrap desktop:max-[900px]:grid desktop:max-[900px]:gap-x-4 desktop:max-[900px]:gap-y-1.5 desktop:max-[900px]:text-[15px]">
                {legalLinks.map((link) => (
                    <PlainLink
                        className="flex min-h-touch items-center desktop:min-h-0 desktop:leading-5"
                        key={`${link.address} ${link.text}`}
                        {...linkTarget(pageLinkOf(link))}
                    >
                        <span className="link-line">{link.text}</span>
                    </PlainLink>
                ))}
                <p className="col-span-full text-primary-900 desktop:leading-5 desktop:text-balance">
                    <span dir="ltr">
                        <span className="relative top-[0.135em]">©</span>{' '}
                        <ShownYear year={year} />{' '}
                        {shopName}
                    </span>
                </p>
            </div>
            <div className="-mx-space-11-12 desktop:-my-4">
                <LanguagePicker />
            </div>
        </FooterGroup>
    );
}

export function SiteFooter({
    company,
    hours,
    largeLogo,
    legalLinks,
    links,
    newsletter,
    newsletterForm,
    partners,
    routeAddress,
    shopName,
    showsSocials,
    year,
}: SiteFooterProps) {
    return (
            <footer
                className={cn(
                    LAST_PANEL_COLOR,
                    'relative mt-[39px] overflow-x-clip bg-primary-200 px-gutter pt-[calc(var(--radius-panel)+var(--spacing-space-33-40))] pb-space-33-40 text-primary-950 [--footer-column:calc(var(--footer-links-size)*7.2+clamp(44px,5.4vw,100px))] [--footer-links-size:clamp(26px,min(3.1vw,5.6svh),48px)] before:absolute before:inset-x-0 before:-top-px before:h-(--radius-panel) before:rounded-b-panel before:bg-(--last-panel) desktop:mt-24 desktop:pt-[calc(var(--radius-panel)+56px)] desktop:pb-14 desktop:max-[900px]:[--footer-column:calc(var(--footer-links-size)*7.2+24px)] desktop:max-[900px]:[--footer-links-size:22px] print:hidden',
                    '[:has([data-slot=panels])~&]:mt-0 desktop:[:has([data-slot=panels])~&]:mt-0',
                    'max-desktop:in-[body:has([data-menu-board])]:pb-space-102-124 desktop:max-[1000px]:in-[body:has([data-menu-board])]:pb-space-102-124',
                )}
                data-site-footer
            >
                <div
                    className="isolate grid grid-cols-1 grid-rows-[0_auto_28px_2px_28px_auto_28px_auto] desktop:grid-cols-[minmax(0,1fr)_auto_auto] desktop:grid-rows-[0_auto_56px_2px_56px_auto_0] desktop:gap-x-[clamp(24px,2.6vw,48px)]"
                >
                    <div className="col-span-full row-start-2 grid grid-cols-2 gap-x-space-14-16 gap-y-space-26-32 max-[380px]:gap-x-2 max-[349px]:grid-cols-[minmax(0,1fr)_max-content] desktop:grid-cols-subgrid desktop:gap-x-[inherit] desktop:gap-y-[clamp(18px,3.4svh,34px)] large-text:grid-cols-1">
                        <FooterLinks links={links} />
                        {company && (
                            <>
                                <Visit
                                    address={company.address}
                                    hours={hours}
                                    routeAddress={routeAddress}
                                />
                                <Contact company={company} />
                                {showsSocials && (
                                    <Socials socials={company.socials} />
                                )}
                            </>
                        )}
                        <Partners partners={partners} />
                    </div>
                    <FooterLine />
                    {newsletter && (
                        <Newsletter {...newsletter} form={newsletterForm} />
                    )}
                    <div className="col-start-1 row-start-8 grid gap-4 desktop:row-start-6 desktop:grid-cols-[var(--footer-column)_minmax(0,1fr)] desktop:items-center desktop:justify-normal desktop:gap-0 desktop:self-center desktop:max-[900px]:grid-cols-1 desktop:max-[900px]:gap-5">
                        <Legal
                            legalLinks={legalLinks}
                            shopName={shopName}
                            year={year}
                        />
                        {largeLogo && (
                            <FooterLogo className="relative aspect-[420/181] h-[90px] desktop:col-start-1 desktop:row-start-1 desktop:h-auto desktop:w-[min(366px,calc(var(--footer-column)-36px))] desktop:max-[900px]:w-60">
                                <Photo
                                    className="object-contain! object-left! rtl:object-right!"
                                    photo={{
                                        ...largeLogo,
                                        alternativeText: shopName,
                                    }}
                                    sizes="(min-width: 801px) 366px, 209px"
                                />
                            </FooterLogo>
                        )}
                    </div>
                </div>
                <KeyboardRoom />
            </footer>
    );
}
