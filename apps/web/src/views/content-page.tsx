import { readPageLinks } from '~/server/content/page-links';

import { PageFrame } from './page-frame';
import { pickView } from './pick-view';
import type { ViewProps, Views } from './types';

interface OpenPageProps extends ViewProps {
    readonly views: Views;
}

export async function OpenPageView({ page, views, ...props }: OpenPageProps) {
    const name = pickView(page, await readPageLinks());
    const View = views[name];
    if (View === undefined) {
        throw new Error(`The page ${page.id} asks for the view ${name}.`);
    }
    return <View {...props} page={page} />;
}

export function ContentPage({
    address,
    ...props
}: Omit<OpenPageProps, 'page'> & { readonly address: string }) {
    return (
        <PageFrame address={address}>
            {(page) => <OpenPageView {...props} page={page} />}
        </PageFrame>
    );
}
