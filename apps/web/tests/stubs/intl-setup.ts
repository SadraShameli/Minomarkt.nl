import type { ReactNode } from 'react';
import type * as ReactDomClient from 'react-dom/client';
import type * as ReactDomServer from 'react-dom/server';
import { vi } from 'vitest';

async function inDutch(): Promise<(node: ReactNode) => ReactNode> {
    const { Locale } = await import('@minomarkt/shared/values/locale');
    const { withMessages } = await import('@minomarkt/web/tests/with-messages');
    return (node) => withMessages(Locale.Dutch, node);
}

vi.mock('react-dom/client', async (load) => {
    const actual = await load<typeof ReactDomClient>();
    const dutch = await inDutch();
    return {
        ...actual,
        createRoot: (...input: Parameters<typeof actual.createRoot>) => {
            const root = actual.createRoot(...input);
            return {
                render: (node: ReactNode) => root.render(dutch(node)),
                unmount: () => root.unmount(),
            };
        },
        hydrateRoot: (
            container: Parameters<typeof actual.hydrateRoot>[0],
            node: ReactNode,
            options?: Parameters<typeof actual.hydrateRoot>[2],
        ) => {
            const root = actual.hydrateRoot(container, dutch(node), options);
            return {
                render: (next: ReactNode) => root.render(dutch(next)),
                unmount: () => root.unmount(),
            };
        },
    };
});

vi.mock('react-dom/server', async (load) => {
    const actual = await load<typeof ReactDomServer>();
    const dutch = await inDutch();
    return {
        ...actual,
        renderToStaticMarkup: (node: ReactNode) =>
            actual.renderToStaticMarkup(dutch(node)),
        renderToString: (node: ReactNode) =>
            actual.renderToString(dutch(node)),
    };
});

vi.mock('~/lib/i18n/navigation', async () => {
    const { default: Link } = await import('next/link');
    const navigation = await import('next/navigation');
    return {
        Link,
        permanentRedirect: ({ href }: { readonly href: string }) =>
            navigation.permanentRedirect(href),
        redirect: ({ href }: { readonly href: string }) =>
            navigation.redirect(href),
        usePathname: () => navigation.usePathname(),
        useRouter: () => navigation.useRouter(),
    };
});

vi.mock('next-intl/server', async () => {
    const { Locale } = await import('@minomarkt/shared/values/locale');
    const { messagesIn } = await import('~/lib/i18n/messages');
    const { translatorIn } =
        await import('@minomarkt/web/tests/translator-in');
    return {
        getLocale: () => Promise.resolve(Locale.Dutch),
        getMessages: () => Promise.resolve(messagesIn(Locale.Dutch)),
        getTranslations: (part: Parameters<typeof translatorIn>[1]) =>
            Promise.resolve(translatorIn(Locale.Dutch, part)),
    };
});
