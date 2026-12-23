<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

final readonly class AlgoliaRecord
{
    /**
     * @param list<string> $titleWords
     * @param list<string> $excerptWords
     * @param list<string> $categories
     * @param list<string> $categoryWords
     */
    public function __construct(
        public string $objectId,
        public string $postType,
        public string $group,
        public string $groupTitle,
        public string $title,
        public string $dishName,
        public array $titleWords,
        public string $excerpt,
        public array $excerptWords,
        public string $content,
        public array $categories,
        public array $categoryWords,
        public string $url,
        public ?string $image,
        public float $weight,
        public ?int $salesRank,
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            AlgoliaAttribute::ObjectId->value => $this->objectId,
            AlgoliaAttribute::PostType->value => $this->postType,
            AlgoliaAttribute::Group->value => $this->group,
            AlgoliaAttribute::GroupTitle->value => $this->groupTitle,
            AlgoliaAttribute::Title->value => $this->title,
            AlgoliaAttribute::DishName->value => $this->dishName,
            AlgoliaAttribute::TitleWords->value => $this->titleWords,
            AlgoliaAttribute::Excerpt->value => $this->excerpt,
            AlgoliaAttribute::ExcerptWords->value => $this->excerptWords,
            AlgoliaAttribute::Content->value => $this->content,
            AlgoliaAttribute::Categories->value => $this->categories,
            AlgoliaAttribute::CategoryWords->value => $this->categoryWords,
            AlgoliaAttribute::Url->value => $this->url,
            AlgoliaAttribute::Image->value => $this->image,
            AlgoliaAttribute::Weight->value => $this->weight,
            AlgoliaAttribute::SalesRank->value => $this->salesRank,
        ];
    }

    public function fingerprint(string $indexName): string
    {
        return md5($indexName . serialize($this->toArray()));
    }
}
