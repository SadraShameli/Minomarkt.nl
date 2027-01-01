import type { MedusaContainer } from '@medusajs/framework/types';
import type { LineChoice } from '@minomarkt/shared/shapes/choices';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

import { CHOICES_MODULE } from '~/modules/choices/index';
import type { ChoicesService } from '~/modules/choices/service';
import type { LineWords } from '~/workflows/cart/read-cart';

import { inLanguage } from './in-language';

export interface Named {
    readonly id: string;
    readonly name: string;
}

type ChosenHere = Pick<LineChoice, 'groupTitle' | 'label'> & {
    readonly choiceId: string | null;
    readonly groupId: string | null;
};

export interface LineToName {
    readonly choices: readonly ChosenHere[];
    readonly dishId: string | null;
    readonly name: string;
    readonly package: {
        readonly name: string;
        readonly packageId: string | null;
    } | null;
}

const WITHOUT_ID = '';

function keyOf(...ids: readonly (string | null)[]): string {
    return JSON.stringify(ids);
}

export async function namesInLanguage(
    scope: MedusaContainer,
    language: Locale,
    named: readonly Named[],
): Promise<string[]> {
    const rows = await inLanguage(
        scope,
        language,
        named.map(({ id, name }) => ({ id, label: name, name, title: name })),
    );
    return named.map(({ name: dutch }, place) => {
        const row = rows[place];
        const shown = [row?.title, row?.name, row?.label].find(
            (text) => text !== undefined && text !== dutch,
        );
        return shown ?? dutch;
    });
}

export async function readOwnLabelIds(
    scope: MedusaContainer,
    chosen: readonly {
        readonly choiceId: string | null;
        readonly dishId: string | null;
    }[],
): Promise<(dishId: string | null, choiceId: string | null) => string> {
    const choiceIds = chosen.flatMap(({ choiceId }) => choiceId ?? []);
    const dishIds = chosen.flatMap(({ dishId }) => dishId ?? []);
    const rows =
        choiceIds.length === 0 || dishIds.length === 0
            ? []
            : await scope
                  .resolve<ChoicesService>(CHOICES_MODULE)
                  .listDishChoices({
                      choice_id: [...new Set(choiceIds)],
                      product_id: [...new Set(dishIds)],
                  });
    const ownIds = new Map(
        rows
            .filter(({ label }) => label !== null)
            .map(({ choice_id, id, product_id }) => [
                keyOf(product_id, choice_id),
                id,
            ]),
    );
    return (dishId, choiceId) =>
        ownIds.get(keyOf(dishId, choiceId)) ?? choiceId ?? WITHOUT_ID;
}

export async function linesInLanguage(
    scope: MedusaContainer,
    language: Locale,
    lines: readonly LineToName[],
): Promise<LineWords[]> {
    const labelIdOf =
        language === DEFAULT_LOCALE
            ? () => WITHOUT_ID
            : await readOwnLabelIds(
                  scope,
                  lines.flatMap(({ choices, dishId }) =>
                      choices.map(({ choiceId }) => ({ choiceId, dishId })),
                  ),
              );
    const named = lines.flatMap(
        ({ choices, dishId, name, package: ordered }): Named[] => [
            { id: dishId ?? WITHOUT_ID, name },
            ...(ordered === null
                ? []
                : [
                      {
                          id: ordered.packageId ?? WITHOUT_ID,
                          name: ordered.name,
                      },
                  ]),
            ...choices.flatMap(({ choiceId, groupId, groupTitle, label }) => [
                { id: groupId ?? WITHOUT_ID, name: groupTitle },
                { id: labelIdOf(dishId, choiceId), name: label },
            ]),
        ],
    );
    const names = await namesInLanguage(scope, language, named);
    const shown = new Map(
        named.map(({ id, name }, place) => [keyOf(id, name), names[place]]),
    );
    const wordOf = (id: string | null, name: string): string =>
        shown.get(keyOf(id ?? WITHOUT_ID, name)) ?? name;
    return lines.map(({ choices, dishId, name, package: ordered }) => ({
        name: wordOf(dishId, name),
        packageName:
            ordered === null ? null : wordOf(ordered.packageId, ordered.name),
        choices: choices.map(({ choiceId, groupId, groupTitle, label }) => ({
            choiceId,
            groupTitle: wordOf(groupId, groupTitle),
            label: wordOf(labelIdOf(dishId, choiceId), label),
        })),
    }));
}

export function withWords<Line extends LineToName>(
    line: Line,
    words: LineWords,
): Line {
    const { choices, package: ordered }: LineToName = line;
    return {
        ...line,
        name: words.name,
        package:
            ordered === null
                ? null
                : { ...ordered, name: words.packageName ?? ordered.name },
        choices: choicesWithWords(choices, words),
    };
}

export function choicesWithWords<Choice extends ChosenHere>(
    choices: readonly Choice[],
    words: LineWords,
): Choice[] {
    return choices.map((choice, index) => {
        const atPosition = words.choices[index];
        const shown =
            atPosition?.choiceId === choice.choiceId
                ? atPosition
                : words.choices.find(
                      ({ choiceId }) =>
                          choiceId !== null && choiceId === choice.choiceId,
                  );
        return shown === undefined
            ? choice
            : {
                  ...choice,
                  groupTitle: shown.groupTitle,
                  label: shown.label,
              };
    });
}
