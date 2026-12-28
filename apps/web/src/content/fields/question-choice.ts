import type { Condition, Field } from 'payload';

import { richText } from './rich-text';

const isTyped: Condition = (_, { useQuestions }) => useQuestions === false;
const isFromList: Condition = (_, { useQuestions }) => useQuestions !== false;
const isWholeGroup: Condition = (_, { chooseQuestions, useQuestions }) =>
    useQuestions !== false && chooseQuestions !== true;
const isChosen: Condition = (_, { chooseQuestions, useQuestions }) =>
    useQuestions !== false && chooseQuestions === true;

export function questionChoice(): Field[] {
    return [
        {
            admin: {
                description:
                    'Aan: de vragen komen uit de lijst met vragen. Uit: je typt ze hier.',
            },
            defaultValue: true,
            label: 'Vragen uit het menu FAQ gebruiken',
            name: 'useQuestions',
            type: 'checkbox',
        },
        {
            admin: {
                condition: isFromList,
                description:
                    'Aan: je kiest de vragen hieronder. Uit: de site toont alle vragen uit de gekozen groepen.',
            },
            defaultValue: false,
            label: 'Zelf vragen kiezen',
            name: 'chooseQuestions',
            type: 'checkbox',
        },
        {
            admin: {
                condition: isWholeGroup,
                description:
                    'Alleen vragen uit deze groepen staan op de pagina. Leeg: alle vragen.',
            },
            hasMany: true,
            label: 'Groepen vragen',
            name: 'groups',
            relationTo: 'question-groups',
            type: 'relationship',
        },
        {
            admin: {
                condition: isChosen,
                description: 'Staan op de pagina, in deze volgorde.',
            },
            filterOptions: { _status: { equals: 'published' } },
            hasMany: true,
            label: 'Gekozen vragen',
            name: 'questions',
            relationTo: 'questions',
            type: 'relationship',
        },
        {
            admin: {
                condition: isTyped,
                description:
                    'De vragen en antwoorden, in deze volgorde. Google kan ze ook tonen.',
            },
            fields: [
                {
                    admin: { description: 'De regel waar je op klikt.' },
                    label: 'Vraag',
                    localized: true,
                    name: 'question',
                    required: true,
                    type: 'text',
                },
                richText({
                    description: 'Klapt open onder de vraag.',
                    label: 'Antwoord',
                    name: 'answer',
                }),
            ],
            label: 'Vragen',
            labels: { plural: 'Vragen', singular: 'Vraag' },
            name: 'items',
            type: 'array',
        },
    ];
}
