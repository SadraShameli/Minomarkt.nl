<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

use App\Search\SearchSynonym;
use App\Search\SearchSynonyms;

final class AlgoliaIndexSettings
{
    private const string LANGUAGE = 'nl';

    private const string ONE_WAY_SYNONYM = 'oneWaySynonym';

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
                AlgoliaAttribute::Title->value,
                AlgoliaAttribute::Categories->value,
                AlgoliaAttribute::Excerpt->value,
                AlgoliaAttribute::Content->unordered(),
            ],
            'attributesForFaceting' => [AlgoliaAttribute::PostType->filterOnly()],
            'customRanking' => [AlgoliaAttribute::Weight->descending(), AlgoliaAttribute::SalesRank->ascending()],
            'attributesToRetrieve' => self::displayAttributes(),
            'unretrievableAttributes' => [AlgoliaAttribute::SalesRank->value],
            'attributesToHighlight' => [AlgoliaAttribute::Title->value],
            'attributesToSnippet' => [],
            'queryLanguages' => [self::LANGUAGE],
            'indexLanguages' => [self::LANGUAGE],
            'ignorePlurals' => true,
            'removeStopWords' => true,
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    public static function synonyms(): array
    {
        return array_map(static fn (SearchSynonym $synonym): array => [
            AlgoliaAttribute::ObjectId->value => $synonym->id(),
            'type' => self::ONE_WAY_SYNONYM,
            'input' => $synonym->term,
            'synonyms' => [$synonym->synonym],
        ], SearchSynonyms::all());
    }
}
