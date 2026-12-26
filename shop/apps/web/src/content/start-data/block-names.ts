import { SelectionMode } from '~/blocks/menu-book/menu-settings';

import { dishes as inventedDishes } from '../../../../../infra/start-data/data/dishes';
import type { ChoiceGroupKey } from '../../../../../infra/start-data/data/choices';
import type {
    PageBlock,
    siteTexts,
} from '../../../../../infra/start-data/data/pages';

const COLUMN_GROUP: ChoiceGroupKey = 'bodem';
const EXTRA_GROUP: ChoiceGroupKey = 'extra-beleg';

type Values = Record<string, unknown>;

type Block<Name extends PageBlock['block']> = Extract<
    PageBlock,
    { readonly block: Name }
>;

function accordion({ from, own, ...rest }: Block<'accordion'>): Values {
    return {
        ...rest,
        chooseQuestions: from === 'questions',
        items: own,
        useQuestions: from !== 'own',
    };
}

function form({ amounts, ...rest }: Block<'form'>): Values {
    return {
        ...rest,
        amountsArticle: amounts?.article,
        amountsTitle: amounts?.title,
        portions: amounts?.dishes.map(({ advice, name, photo }) => ({
            advice,
            dish: photo,
            name,
        })),
    };
}

function menuBook({ categories, ...rest }: Block<'menu-book'>): Values {
    return {
        ...rest,
        categories: categories.map(
            ({ category, dishes, hasChoiceColumn, hasExtraChoices, isTall }) => {
                const [first, ...others] =
                    inventedDishes.find((dish) =>
                        dish.categories.includes(category),
                    )?.choiceGroups ?? [];
                const extras = hasChoiceColumn ? others : [first, ...others];
                return {
                    category,
                    columnGroup: hasChoiceColumn ? first : undefined,
                    dishes,
                    extraGroups: hasExtraChoices
                        ? extras.filter((key) => key !== undefined).slice(0, 1)
                        : [],
                    isTall,
                };
            },
        ),
        selectionMode: categories.length === 0 ? 'automatic' : 'manual',
    };
}

function menuBook({ categories, ...rest }: Block<'menu-book'>): Values {
    return {
        ...rest,
        categories: categories.map(
            ({ hasChoiceColumn, hasExtraChoices, ...shown }) => ({
                ...shown,
                columnGroup: hasChoiceColumn ? COLUMN_GROUP : null,
                extraGroups: hasExtraChoices ? [EXTRA_GROUP] : [],
            }),
        ),
        selectionMode: SelectionMode.Manual,
    };
}

function named(block: PageBlock): Values {
    switch (block.block) {
        case 'accordion':
            return accordion(block);
        case 'account-dashboard': {
            const { text, title, ...rest } = block;
            return { ...rest, heading: title, intro: text };
        }
        case 'counter': {
            const { figures, ...rest } = block;
            return {
                ...rest,
                items: figures.map(({ after, before, figure, text }) => ({
                    number: figure,
                    prefix: before,
                    suffix: after,
                    text,
                })),
            };
        }
        case 'form':
            return form(block);
        case 'google-map': {
            const { showsTitle, ...rest } = block;
            return { ...rest, showContent: showsTitle };
        }
        case 'image-grid': {
            const { photos, ...rest } = block;
            return {
                ...rest,
                items: photos.map(({ button, photo }) => ({
                    link: button,
                    photo,
                })),
            };
        }
        case 'latest-articles': {
            const { amount, ...rest } = block;
            return { ...rest, count: amount };
        }
        case 'menu-book':
            return menuBook(block);
        case 'menu-book':
            return menuBook(block);
        case 'product-overview': {
            const { categories, showsTitle, ...rest } = block;
            return {
                ...rest,
                firstCategories: categories,
                showsText: showsTitle,
            };
        }
        case 'shop-hero': {
            const { line, ...rest } = block;
            return { ...rest, eyebrow: line };
        }
        case 'split-content': {
            const { facts, ...rest } = block;
            return {
                ...rest,
                facts: facts.map(({ drawing, spoken, word }) => ({
                    description: spoken,
                    drawing,
                    label: word,
                })),
            };
        }
        default:
            return { ...block };
    }
}

export function namesOfBlock(shown: PageBlock): Values {
    const { block: _, ...values } = named(shown);
    return values;
}

export function namesOfFooter({
    partnerLogos,
    showsLogo,
    showsNewsletterForm,
    showsPartnerLogos,
    showsSocials,
    ...texts
}: typeof siteTexts.footer): Values {
    return {
        ...texts,
        logos: partnerLogos,
        newsletterForm: showsNewsletterForm,
        settings: {
            showLogo: showsLogo,
            showLogos: showsPartnerLogos,
            showSocials: showsSocials,
        },
    };
}

export function namesOfPackagesPage({
    searchDescription,
    ...texts
}: typeof siteTexts.packagesPage): Values {
    return { ...texts, googleText: searchDescription };
}
