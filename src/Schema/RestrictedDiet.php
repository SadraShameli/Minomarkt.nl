<?php

declare(strict_types=1);

namespace App\Schema;

enum RestrictedDiet: string
{
    case VEGETARIAN = 'https://schema.org/VegetarianDiet';

    case VEGAN = 'https://schema.org/VeganDiet';

    case HALAL = 'https://schema.org/HalalDiet';

    case GLUTEN_FREE = 'https://schema.org/GlutenFreeDiet';

    public const TAXONOMY = 'diet';

    public static function fromSlug(string $slug): ?self
    {
        $normalized = strtolower(trim($slug));
        foreach (self::cases() as $diet) {
            if (in_array($normalized, $diet->slugs(), true)) {
                return $diet;
            }
        }

        return null;
    }

    public function termSlug(): string
    {
        return $this->slugs()[0];
    }

    /**
     * @return non-empty-list<string>
     */
    private function slugs(): array
    {
        return match ($this) {
            self::VEGETARIAN => ['vegetarisch', 'vegetarian'],
            self::VEGAN => ['veganistisch', 'vegan'],
            self::HALAL => ['halal'],
            self::GLUTEN_FREE => ['glutenvrij', 'gluten-free', 'gluten-vrij'],
        };
    }

    /**
     * @return array<int, string>
     */
    public static function forProduct(int $productId): array
    {
        $slugs = wp_get_post_terms($productId, self::TAXONOMY, ['fields' => 'slugs']);
        if (is_wp_error($slugs)) {
            return [];
        }

        $diets = [];
        foreach ($slugs as $slug) {
            $diet = self::fromSlug((string) $slug);
            if ($diet instanceof self) {
                $diets[$diet->value] = $diet->value;
            }
        }

        return array_values($diets);
    }
}
