<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

use App\Search\SearchSynonyms;

final class AlgoliaIndexSettings
{
    private const string LANGUAGE = 'nl';

    /** @var list<string> */
    private const array EXACT_WORDS = ['vegan', 'veganistisch', 'halal'];

    private const string WEAKER_SYNONYM = 'altCorrection1';

    /**
     * @return list<string>
     */
    public static function displayAttributes(): array
    {
        return [
            AlgoliaAttribute::Title->value,
            AlgoliaAttribute::Group->value,
            AlgoliaAttribute::GroupTitle->value,
            AlgoliaAttribute::Excerpt->value,
            AlgoliaAttribute::Url->value,
            AlgoliaAttribute::Image->value,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function settings(): array
    {
        return [
            'searchableAttributes' => [
                AlgoliaAttribute::DishName->value,
                AlgoliaAttribute::Title->sharingRankWith(AlgoliaAttribute::TitleWords),
                AlgoliaAttribute::Categories->sharingRankWith(AlgoliaAttribute::CategoryWords),
                AlgoliaAttribute::Excerpt->sharingRankWith(AlgoliaAttribute::ExcerptWords),
                AlgoliaAttribute::Content->unordered(),
            ],
            'attributesForFaceting' => [AlgoliaAttribute::PostType->filterOnly()],
            'ranking' => ['typo', 'geo', 'words', 'filters', 'attribute', AlgoliaAttribute::Weight->descending(), 'proximity', 'exact', 'custom'],
            'customRanking' => [AlgoliaAttribute::Weight->descending(), AlgoliaAttribute::SalesRank->ascending()],
            'attributesToRetrieve' => self::displayAttributes(),
            'unretrievableAttributes' => [AlgoliaAttribute::SalesRank->value, AlgoliaAttribute::DishName->value, AlgoliaAttribute::TitleWords->value, AlgoliaAttribute::CategoryWords->value, AlgoliaAttribute::ExcerptWords->value],
            'attributesToHighlight' => [AlgoliaAttribute::Title->value],
            'attributesToSnippet' => [],
            'queryLanguages' => [self::LANGUAGE],
            'indexLanguages' => [self::LANGUAGE],
            'ignorePlurals' => true,
            'removeStopWords' => true,
            'removeWordsIfNoResults' => 'allOptional',
            'typoTolerance' => 'min',
            'disableTypoToleranceOnWords' => self::EXACT_WORDS,
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    public static function synonyms(): array
    {
        $synonyms = [];
        foreach (SearchSynonyms::all() as $synonym) {
            $found = array_values(array_filter($synonym->found, self::isOneWord(...)));
            if ($found !== [] && self::isOneWord($synonym->term)) {
                $synonyms[] = [
                    AlgoliaAttribute::ObjectId->value => $synonym->id(),
                    'type' => self::WEAKER_SYNONYM,
                    'word' => $synonym->term,
                    'corrections' => $found,
                ];
            }
        }

        return $synonyms;
    }

    private static function isOneWord(string $words): bool
    {
        return !str_contains($words, ' ');
    }
}
