<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

final readonly class AlgoliaClickAttribution
{
    public const string COOKIE = 'mino_algolia_attribution';

    public const string USER_TOKEN_COOKIE = '_ALGOLIA';

    private const string QUERY_ID = 'q';

    private const string INDEX_NAME = 'i';

    private const string ORDER_PRODUCT_ID = 'productId';

    private const string ORDER_QUERY_ID = 'queryId';

    private const string ORDER_INDEX_NAME = 'indexName';

    public function __construct(
        public int $productId,
        public string $queryId,
        public string $indexName,
    ) {
    }

    /**
     * @return array<int, self>
     */
    public static function fromCookie(): array
    {
        $raw = $_COOKIE[self::COOKIE] ?? null;
        $decoded = is_string($raw) ? json_decode(rawurldecode(wp_unslash($raw)), true) : null;
        if (!is_array($decoded)) {
            return [];
        }

        $attributions = [];
        foreach ($decoded as $productId => $entry) {
            $queryId = is_array($entry) ? ($entry[self::QUERY_ID] ?? null) : null;
            $indexName = is_array($entry) ? ($entry[self::INDEX_NAME] ?? null) : null;
            if (is_numeric($productId) && is_string($queryId) && is_string($indexName)) {
                $attributions[(int) $productId] = new self((int) $productId, sanitize_text_field($queryId), sanitize_text_field($indexName));
            }
        }

        return $attributions;
    }

    public static function userTokenFromCookie(): ?string
    {
        $raw = $_COOKIE[self::USER_TOKEN_COOKIE] ?? null;
        $token = is_string($raw) ? sanitize_text_field(wp_unslash($raw)) : '';

        return $token !== '' ? $token : null;
    }

    /**
     * @param mixed $stored
     * @return array<int, self>
     */
    public static function fromOrderMeta(mixed $stored): array
    {
        if (!is_array($stored)) {
            return [];
        }

        $attributions = [];
        foreach ($stored as $entry) {
            $productId = is_array($entry) ? ($entry[self::ORDER_PRODUCT_ID] ?? null) : null;
            $queryId = is_array($entry) ? ($entry[self::ORDER_QUERY_ID] ?? null) : null;
            $indexName = is_array($entry) ? ($entry[self::ORDER_INDEX_NAME] ?? null) : null;
            if (is_int($productId) && is_string($queryId) && is_string($indexName)) {
                $attributions[$productId] = new self($productId, $queryId, $indexName);
            }
        }

        return $attributions;
    }

    /**
     * @return array{productId: int, queryId: string, indexName: string}
     */
    public function toOrderMeta(): array
    {
        return [self::ORDER_PRODUCT_ID => $this->productId, self::ORDER_QUERY_ID => $this->queryId, self::ORDER_INDEX_NAME => $this->indexName];
    }
}
