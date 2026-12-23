<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

enum AlgoliaAttribute: string
{
    case ObjectId = 'objectID';
    case PostType = 'postType';
    case Group = 'group';
    case GroupTitle = 'groupTitle';
    case Title = 'title';
    case DishName = 'dishName';
    case TitleWords = 'titleWords';
    case Excerpt = 'excerpt';
    case ExcerptWords = 'excerptWords';
    case Content = 'content';
    case Categories = 'categories';
    case CategoryWords = 'categoryWords';
    case Url = 'url';
    case Image = 'image';
    case Weight = 'weight';
    case SalesRank = 'salesRank';

    public function unordered(): string
    {
        return 'unordered(' . $this->value . ')';
    }

    public function sharingRankWith(self $other): string
    {
        return $this->value . ',' . $other->value;
    }

    public function filterOnly(): string
    {
        return 'filterOnly(' . $this->value . ')';
    }

    public function descending(): string
    {
        return 'desc(' . $this->value . ')';
    }

    public function ascending(): string
    {
        return 'asc(' . $this->value . ')';
    }

    /**
     * @param list<string> $values
     */
    public function anyOf(array $values): string
    {
        return implode(' OR ', array_map(
            fn (string $value): string => $this->value . ':"' . addcslashes($value, '"\\') . '"',
            $values,
        ));
    }
}
