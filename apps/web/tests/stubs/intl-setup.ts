import type * as TestingLibrary from '@testing-library/react';
import {
    createElement,
    type ElementType,
    Fragment,
    type ReactNode,
} from 'react';
import type * as ReactDomServer from 'react-dom/server';
import type * as ReactDomStatic from 'react-dom/static';
import { vi } from 'vitest';

async function inDutch(): Promise<(node: ReactNode) => ReactNode> {
    const { Locale } = await import('@minomarkt/shared/values/locale');
    const { withMessages } = await import('@minomarkt/web/tests/with-messages');
    return (node) => withMessages(Locale.Dutch, node);
}

vi.mock('@testing-library/react', async (load) => {
    const actual = await load<typeof TestingLibrary>();
    const dutch = await inDutch();
    const inWords =
        (Own: ElementType<{ children: ReactNode }> = Fragment) =>
        ({ children }: { readonly children: ReactNode }) =>
            dutch(createElement(Own, null, children));
    return {
        ...actual,
        render: (node: ReactNode, options?: TestingLibrary.RenderOptions) =>
            actual.render(node, {
                ...options,
                wrapper: inWords(options?.wrapper),
            }),
        renderHook: <Result, Props>(
            hook: (props: Props) => Result,
            options?: TestingLibrary.RenderHookOptions<Props>,
        ) =>
            actual.renderHook(hook, {
                ...options,
                wrapper: inWords(options?.wrapper),
            }),
    };
});

vi.mock('react-dom/server', async (load) => {
    const actual = await load<typeof ReactDomServer>();
    const dutch = await inDutch();
    return {
        ...actual,
        renderToStaticMarkup: (node: ReactNode) =>
            actual.renderToStaticMarkup(dutch(node)),
        renderToString: (node: ReactNode) => actual.renderToString(dutch(node)),
    };
});

vi.mock('react-dom/static', async (load) => {
    const actual = await load<typeof ReactDomStatic>();
    const dutch = await inDutch();
    return {
        ...actual,
        prerenderToNodeStream: (
            node: ReactNode,
            options?: ReactDomStatic.PrerenderOptions,
        ) => actual.prerenderToNodeStream(dutch(node), options),
    };
});

vi.mock('~/lib/i18n/navigation', async () => {
    const { default: Link } = await import('next/link');
    const navigation = await import('next/navigation');
    return {
        Link,
        redirect: ({ href }: { readonly href: string }) =>
            navigation.redirect(href),
        usePathname: () => navigation.usePathname(),
        useRouter: () => navigation.useRouter(),
    };
});

vi.mock('next-intl/server', async () => {
    const { Locale } = await import('@minomarkt/shared/values/locale');
    const { messagesIn } = await import('~/lib/i18n/messages');
    const { translatorIn } = await import('@minomarkt/web/tests/translator-in');
    return {
        getLocale: () => Promise.resolve(Locale.Dutch),
        getMessages: () => Promise.resolve(messagesIn(Locale.Dutch)),
        getTranslations: (part: Parameters<typeof translatorIn>[1]) =>
            Promise.resolve(translatorIn(Locale.Dutch, part)),
    };
});
