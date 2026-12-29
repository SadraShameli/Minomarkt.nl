import type { Page, Route } from '@playwright/test';
import { z } from 'zod';

const Group = z.looseObject({
    choices: z.array(z.looseObject({ id: z.string() })),
    id: z.string(),
    title: z.string().optional(),
});
const WithGroups = z.looseObject({ choiceGroups: z.array(Group) });
const WindowAnswer = z.looseObject({
    dish: WithGroups.optional(),
    dishes: z.array(WithGroups).optional(),
});

interface OtherChoices {
    readonly change: (group: z.infer<typeof Group>) => object;
    readonly title: string;
    readonly window: string;
}

export async function giveOtherChoices(
    page: Page,
    { change, title, window }: OtherChoices,
): Promise<void> {
    const real = await page.request.get(window);
    const { dish: only, dishes: more = [] } = WindowAnswer.parse(
        await real.json(),
    );
    const ids = new Set(
        [...(only ? [only] : []), ...more]
            .flatMap(({ choiceGroups }) => choiceGroups)
            .filter((group) => group.title === title)
            .map(({ id }) => id),
    );
    const changed = (dish: z.infer<typeof WithGroups>) => ({
        ...dish,
        choiceGroups: dish.choiceGroups.map((group) =>
            ids.has(group.id) ? { ...group, ...change(group) } : group,
        ),
    });
    const answerChanged = async (route: Route): Promise<void> => {
        const response = await route.fetch();
        const { dish, dishes, ...rest } = WindowAnswer.parse(
            await response.json(),
        );
        await route.fulfill({
            json: {
                ...rest,
                ...(dish && { dish: changed(dish) }),
                ...(dishes && { dishes: dishes.map(changed) }),
            },
            response,
        });
    };
    await page.route(`**${window}`, answerChanged);
    await page.route('**/api/menu/now?ids=*', answerChanged);
}
