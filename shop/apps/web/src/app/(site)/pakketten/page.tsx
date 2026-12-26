import { isProblem } from '@minomarkt/shared/shapes/answers';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import * as z from 'zod';

import { packagesTexts } from '~/content/packages-page-texts';
import { pageTitle, titleOfListPage } from '~/features/findability';
import type { AskedParameters } from '~/features/menu/catalogue/selection';
import { PackagesScreen } from '~/features/menu/packages/packages-screen';
import { packagesView } from '~/features/menu/packages/packages-selection';
import { readGlobal } from '~/server/content';
import { readMenu, readSettings } from '~/server/shop';

interface PackagesPageProps {
    readonly searchParams: Promise<AskedParameters>;
}

const PackagesPageFields = z.object({
    googleText: z.string().nullable(),
    photoOfPackage: z.string().nullable(),
    text: z.string().nullable(),
    title: z.string().nullable(),
});

async function readPackagesPage(searchParams: Promise<AskedParameters>) {
    await connection();
    const [asked, fields, menu, settings] = await Promise.all([
        searchParams,
        readGlobal('packages-page', PackagesPageFields),
        readMenu(),
        readSettings(),
    ]);
    if (isProblem(menu)) {
        throw new Error(`The menu gave no answer: ${menu.code}`);
    }
    if (isProblem(settings)) {
        throw new Error(`The settings gave no answer: ${settings.code}`);
    }
    const { city, locality } = settings.company.address;
    const pictured = menu.packages.find(
        ({ id }) => id === fields.photoOfPackage,
    );
    return {
        menu,
        photo: pictured?.squarePhoto ?? pictured?.photo ?? null,
        texts: packagesTexts(fields, {
            name: SHOP_NAME,
            town: locality || city,
        }),
        view: packagesView(menu, asked),
    };
}

export async function generateMetadata({
    searchParams,
}: PackagesPageProps): Promise<Metadata> {
    const { texts, view } = await readPackagesPage(searchParams);
    return {
        description: texts.googleText,
        title: titleOfListPage(
            pageTitle({ name: texts.title, searchTitle: '' }),
            view.page,
        ),
    };
}

export default async function PackagesPage({
    searchParams,
}: PackagesPageProps) {
    const { menu, photo, texts, view } = await readPackagesPage(searchParams);

    return (
        <main>
            <PackagesScreen
                dishes={menu.dishes}
                photo={photo}
                text={texts.text}
                title={texts.title}
                view={view}
            />
        </main>
    );
}
