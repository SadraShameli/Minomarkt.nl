import tseslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import perfectionist from 'eslint-plugin-perfectionist';
import reactHooks from 'eslint-plugin-react-hooks';

const PARENT_IMPORT_PATTERN = {
    message:
        "Import through the ~/ alias (for example '~/scripts/utils/api'); only same-folder './' imports stay relative.",
    regex: String.raw`^\.\.(?:/|$)`,
};

const BARREL_IMPORT_PATTERN = {
    message:
        "Import a module through its index.ts barrel (for example '~/scripts/utils' or '~/scripts/menu-book-tv/menu'), not one of its files.",
    regex: String.raw`^~/scripts/(?:utils|types|menu-book-tv/(?:board|components|errors|export|format|menu))/`,
};

export default [
    {
        ignores: ['tests/e2e/.output/**'],
    },
    {
        plugins: {
            perfectionist,
            '@typescript-eslint': tseslint,
        },
        languageOptions: {
            parser: tsParser,
            parserOptions: {
                ecmaVersion: 'latest',
                sourceType: 'module',
                ecmaFeatures: {
                    jsx: true,
                },
            },
        },
        rules: {
            '@typescript-eslint/no-explicit-any': 'error',
            'perfectionist/sort-imports': [
                'error',
                {
                    type: 'natural',
                    order: 'asc',
                },
            ],
            'no-restricted-imports': [
                'error',
                { patterns: [PARENT_IMPORT_PATTERN, BARREL_IMPORT_PATTERN] },
            ],
        },
        files: ['assets/**/*.{ts,tsx}'],
    },
    {
        plugins: {
            perfectionist,
            '@typescript-eslint': tseslint,
        },
        languageOptions: {
            parser: tsParser,
            parserOptions: {
                ecmaVersion: 'latest',
                projectService: true,
                sourceType: 'module',
            },
        },
        rules: {
            '@typescript-eslint/await-thenable': 'error',
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/no-floating-promises': 'error',
            'perfectionist/sort-imports': [
                'error',
                {
                    type: 'natural',
                    order: 'asc',
                },
            ],
        },
        files: ['tests/**/*.ts'],
    },
    {
        plugins: {
            'react-hooks': reactHooks,
        },
        rules: reactHooks.configs.recommended.rules,
        files: ['assets/**/*.tsx'],
    },
];
