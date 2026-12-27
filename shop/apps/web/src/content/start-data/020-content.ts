import {
    articles,
    partnerLogos,
    questionGroups,
    questions,
    quotes,
    topics,
} from '../../../../../infra/start-data/data/pages';
import { makeRecordFinder, pageAddressOf } from './finder';
import { dateOf, ensure, ensureInState, load, textOf } from './tools';

const LIVE = { _status: 'published' } as const;

await load(async (payload) => {
    const find = makeRecordFinder(payload);
    for (const { address, name, searchTitle } of topics) {
        const where = { address: { equals: address } };
        await ensure(payload, 'topics', where, {
            address,
            meta: { title: searchTitle },
            name,
        });
    }
    for (const { name } of questionGroups) {
        const where = { name: { equals: name } };
        await ensure(payload, 'question-groups', where, { name });
    }
    for (const { answer, group, question } of questions) {
        await ensure(
            payload,
            'questions',
            { question: { equals: question } },
            {
                ...LIVE,
                answer: textOf(answer),
                group: await find('question-groups', group),
                question,
            },
        );
    }
    for (const { name, photo, role, text } of quotes) {
        await ensure(
            payload,
            'quotes',
            { name: { equals: name } },
            {
                ...LIVE,
                name,
                photo: photo && (await find('media', photo)),
                role,
                text,
            },
        );
    }
    for (const { address, name, picture } of partnerLogos) {
        await ensure(
            payload,
            'logos',
            { name: { equals: name } },
            {
                ...LIVE,
                link: { kind: 'own_address', url: address },
                name,
                picture: await find('media', picture),
            },
        );
    }
    for (const article of articles) {
        const { paragraphs, photo, state, summary, title, topic } = article;
        const address = pageAddressOf(article.address);
        await ensureInState(
            payload,
            'articles',
            { address: { equals: address } },
            {
                address,
                date: dateOf(article.writtenOn).toISOString(),
                photo: await find('media', photo),
                summary,
                text: textOf(...paragraphs),
                title,
                topic: await find('topics', topic),
            },
            state,
        );
    }
});
