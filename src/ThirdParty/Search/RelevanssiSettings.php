<?php

declare(strict_types=1);

namespace App\ThirdParty\Search;

use App\Core\Bootable;
use App\Product\ProductTaxonomy;
use App\Search\SearchPostTypeWeights;
use App\Search\SearchSynonym;
use App\Search\SearchSynonyms;
use App\ThirdParty\ACF\Base\BaseBlock;

final class RelevanssiSettings implements Bootable
{
    private const string ENABLED = 'on';

    private const string DISABLED = 'off';

    private const string OPERATOR_AND = 'AND';

    private const float CONTENT_BOOST = 1.0;

    private const float TITLE_BOOST = 5.0;

    private const int LOG_RETENTION_DAYS = 90;

    private const string TAXONOMY_WEIGHT_PREFIX = 'post_tagged_with_';

    private const string BLOCK_NAME_KEY = 'blockName';

    private const string SYNONYM_SEPARATOR = '=';

    private const string SYNONYM_PAIR_SEPARATOR = ';';

    private const string STOPWORD_SEPARATOR = ',';

    private const float PRODUCT_CATEGORY_WEIGHT = 2.0;

    /** @var list<string> */
    private const array STOPWORDS = [
        'aan', 'alle', 'alles', 'als', 'ben', 'bent', 'bij', 'dan', 'dat', 'deze', 'die', 'dit', 'door', 'een',
        'heb', 'hebben', 'heeft', 'het', 'hier', 'hoe', 'hun', 'jij', 'jou', 'jouw', 'jullie', 'kan', 'kun', 'kunt',
        'maar', 'meer', 'met', 'mij', 'mijn', 'moet', 'naar', 'niet', 'nog', 'ons', 'onze', 'ook', 'over', 'tot',
        'uit', 'van', 'veel', 'voor', 'waar', 'want', 'was', 'wat', 'wel', 'wie', 'wij', 'wil', 'wordt', 'zal',
        'zich', 'zijn', 'zou',
    ];

    public function boot(): void
    {
        add_filter('pre_option_relevanssi_implicit_operator', static fn (): string => self::OPERATOR_AND);
        add_filter('pre_option_relevanssi_disable_or_fallback', static fn (): string => self::DISABLED);
        add_filter('pre_option_relevanssi_content_boost', static fn (): float => self::CONTENT_BOOST);
        add_filter('pre_option_relevanssi_title_boost', static fn (): float => self::TITLE_BOOST);
        add_filter('pre_option_relevanssi_post_type_weights', [$this, 'postTypeWeights']);
        add_filter('pre_option_relevanssi_synonyms', [$this, 'synonyms']);
        add_filter('pre_option_relevanssi_index_synonyms', static fn (): string => self::ENABLED);
        add_filter('pre_option_relevanssi_stopwords', [$this, 'stopwords']);
        add_filter('pre_option_relevanssi_enable_didyoumean', static fn (): string => self::ENABLED);
        add_filter('pre_option_relevanssi_log_queries', static fn (): string => self::ENABLED);
        add_filter('pre_option_relevanssi_log_queries_with_ip', static fn (): string => self::DISABLED);
        add_filter('pre_option_relevanssi_trim_logs', static fn (): int => self::LOG_RETENTION_DAYS);
        add_filter('pre_option_relevanssi_click_tracking', static fn (): string => self::DISABLED);
        add_filter('relevanssi_block_to_render', [$this, 'skipUnindexedBlock']);
    }

    /**
     * @return array<string, float>
     */
    public function postTypeWeights(): array
    {
        $weights = SearchPostTypeWeights::all();
        $weights[self::TAXONOMY_WEIGHT_PREFIX . ProductTaxonomy::Category->value] = self::PRODUCT_CATEGORY_WEIGHT;

        return $weights;
    }

    /**
     * @return array<string, string>
     */
    public function synonyms(): array
    {
        $pairs = array_map(static fn (SearchSynonym $synonym): string => implode(self::SYNONYM_PAIR_SEPARATOR, array_map(static fn (string $found): string => $synonym->term . self::SYNONYM_SEPARATOR . $found, $synonym->found)), SearchSynonyms::all());

        return [get_locale() => implode(self::SYNONYM_PAIR_SEPARATOR, $pairs)];
    }

    /**
     * @return array<string, string>
     */
    public function stopwords(): array
    {
        return [get_locale() => implode(self::STOPWORD_SEPARATOR, self::STOPWORDS)];
    }

    /**
     * @param array<string, mixed>|null $block
     * @return array<string, mixed>|null
     */
    public function skipUnindexedBlock(?array $block): ?array
    {
        if ($block === null) {
            return null;
        }

        $name = $block[self::BLOCK_NAME_KEY] ?? null;

        return is_string($name) && in_array($name, BaseBlock::unindexedBlockTypeNames(), true) ? null : $block;
    }
}
