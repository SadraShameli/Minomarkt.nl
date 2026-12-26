import { model } from '@medusajs/framework/utils';

export const SearchWord = model
    .define('search_word', {
        id: model.id({ prefix: 'word' }).primaryKey(),
        day: model.text(),
        words: model.text(),
        results: model.number(),
        times: model.number().default(1),
    })
    .indexes([{ on: ['day', 'words'], unique: true }]);
