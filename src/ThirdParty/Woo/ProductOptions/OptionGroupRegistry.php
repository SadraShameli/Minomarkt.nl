<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Content\PostStatus;
use App\Product\Product;
use App\Product\OptionBindingField;

final class OptionGroupRegistry
{
    /** @var array<int, array<int, ResolvedOptionGroup>> */
    private array $cache = [];

    public static function cacheKey(int $productId): string
    {
        return 'product_v4_' . $productId;
    }

    public function invalidate(int $productId): void
    {
        unset($this->cache[$productId]);
        Cache::for(CacheGroup::OptionGroups)->delete(self::cacheKey($productId));
    }

    public function invalidateAll(): void
    {
        $this->cache = [];
        Cache::flushGroup(CacheGroup::OptionGroups);
        acf_get_store('values')->reset();
    }

    /** @param list<int> $productIds */
    public function refresh(array $productIds): void
    {
        $groupIds = self::reloadGroupIds($productIds);
        self::reloadPosts($groupIds);
        $store = Cache::for(CacheGroup::OptionGroups, DAY_IN_SECONDS);
        foreach ($productIds as $productId) {
            $key = self::cacheKey($productId);
            $stored = $store->get($key);
            $this->cache[$productId] = $this->computeForProduct($productId);
            if ($stored !== null && $stored != $this->cache[$productId]) {
                $store->delete($key);
            }
        }
    }

    /**
     * @param list<int> $productIds
     * @return list<int>
     */
    public static function reloadGroupIds(array $productIds): array
    {
        self::reloadPosts($productIds);
        acf_get_store('values')->reset();
        $groupIds = [];
        foreach ($productIds as $productId) {
            foreach (Product::find($productId)?->optionGroupBindings() ?? [] as $binding) {
                $groupIds[] = (int) ($binding[OptionBindingField::Group->value] ?? 0);
            }
        }

        return array_values(array_unique(array_filter($groupIds, static fn (int $groupId): bool => $groupId > 0)));
    }

    /** @param list<int> $postIds */
    private static function reloadPosts(array $postIds): void
    {
        if ($postIds === []) {
            return;
        }
        wp_cache_delete_multiple($postIds, 'post_meta');
        wp_cache_delete_multiple($postIds, 'posts');
        _prime_post_caches($postIds);
    }

    /**
     * @return array<int, ResolvedOptionGroup>
     */
    public function getForProduct(int $productId): array
    {
        if (isset($this->cache[$productId])) {
            return $this->cache[$productId];
        }

        $resolved = Cache::for(CacheGroup::OptionGroups, DAY_IN_SECONDS)
            ->remember(self::cacheKey($productId), fn () => $this->computeForProduct($productId));

        return $this->cache[$productId] = $resolved;
    }

    /**
     * @return array<int, ResolvedOptionGroup>
     */
    private function computeForProduct(int $productId): array
    {
        $product = Product::find($productId);
        $bindings = $product?->optionGroupBindings() ?? [];
        if ($bindings === []) {
            return [];
        }

        $ingredientIds = wp_get_post_terms($productId, 'ingredient', ['fields' => 'ids']);
        $productIngredientIds = is_array($ingredientIds) ? array_map('intval', $ingredientIds) : [];

        $resolved = [];
        foreach ($bindings as $binding) {
            $groupId = isset($binding[OptionBindingField::Group->value]) ? (int) $binding[OptionBindingField::Group->value] : 0;
            if ($groupId <= 0) {
                continue;
            }

            $group = $this->resolve($groupId, is_array($binding[OptionBindingField::Overrides->value] ?? null) ? $binding[OptionBindingField::Overrides->value] : [], $productIngredientIds);
            if ($group === null) {
                continue;
            }

            $resolved[] = $group;
        }

        return $this->placeDependentsAfterController(self::sortRequiredFirst($resolved));
    }

    /**
     * @param array<int, ResolvedOptionGroup> $groups
     * @return array<int, ResolvedOptionGroup>
     */
    private static function sortRequiredFirst(array $groups): array
    {
        usort($groups, static fn (ResolvedOptionGroup $a, ResolvedOptionGroup $b): int => $b->isRequired <=> $a->isRequired);

        return $groups;
    }

    /**
     * @param array<int, ResolvedOptionGroup> $groups
     * @return array<int, ResolvedOptionGroup>
     */
    private function placeDependentsAfterController(array $groups): array
    {
        $present = [];
        foreach ($groups as $group) {
            $present[$group->key] = true;
        }

        $dependents = [];
        $roots = [];
        foreach ($groups as $group) {
            $controllerKey = $group->condition?->groupKey;
            if ($controllerKey !== null && $controllerKey !== $group->key && isset($present[$controllerKey])) {
                $dependents[$controllerKey][] = $group;

                continue;
            }

            $roots[] = $group;
        }

        $ordered = [];
        $placed = [];
        foreach ([...$roots, ...$groups] as $group) {
            $this->place($group, $dependents, $ordered, $placed);
        }

        return $ordered;
    }

    /**
     * @param array<string, array<int, ResolvedOptionGroup>> $dependents
     * @param array<int, ResolvedOptionGroup> $ordered
     * @param array<string, true> $placed
     */
    private function place(ResolvedOptionGroup $group, array $dependents, array &$ordered, array &$placed): void
    {
        if (isset($placed[$group->key])) {
            return;
        }

        $placed[$group->key] = true;
        $ordered[] = $group;

        foreach ($dependents[$group->key] ?? [] as $dependent) {
            $this->place($dependent, $dependents, $ordered, $placed);
        }
    }

    public function getByKey(int $productId, string $key): ?ResolvedOptionGroup
    {
        foreach ($this->getForProduct($productId) as $group) {
            if ($group->key === $key) {
                return $group;
            }
        }

        return null;
    }

    public function findOption(int $productId, string $groupKey, string $optionSlug): ?ResolvedOption
    {
        $group = $this->getByKey($productId, $groupKey);
        if ($group === null) {
            return null;
        }

        foreach ($group->options as $option) {
            if ($option->slug === $optionSlug) {
                return $option;
            }
        }

        return null;
    }

    /**
     * @param array<int, array<string, mixed>> $overrides
     * @param array<int, int> $productIngredientIds
     */
    private function resolve(int $groupId, array $overrides, array $productIngredientIds): ?ResolvedOptionGroup
    {
        $post = get_post($groupId);
        if (!$post instanceof \WP_Post || $post->post_status !== PostStatus::Publish->value) {
            return null;
        }

        $key = sanitize_title($post->post_name);
        $label = trim((string) get_field('title', $groupId));
        if ($label === '') {
            $label = trim($post->post_title);
        }
        if ($key === '' || $label === '') {
            return null;
        }

        $selectionType = SelectionType::fromValue((string) get_field('selection_type', $groupId));
        $isRequired = (bool) get_field('is_required', $groupId);
        $minSelections = max(0, (int) get_field('min_selections', $groupId));
        $maxSelections = max(0, (int) get_field('max_selections', $groupId));

        $overrideMap = $this->indexOverrides($overrides);
        $options = $this->mapOptions(get_field('options', $groupId), $overrideMap, $selectionType, $productIngredientIds);

        if ($options === []) {
            return null;
        }

        return new ResolvedOptionGroup(
            id: $groupId,
            key: $key,
            label: $label,
            helpText: (string) get_field('help_text', $groupId),
            selectionType: $selectionType,
            isRequired: $isRequired,
            minSelections: $minSelections,
            maxSelections: $maxSelections,
            options: $options,
            condition: $this->resolveCondition($groupId),
        );
    }

    private function resolveCondition(int $groupId): ?OptionGroupCondition
    {
        $controllerId = (int) get_field('condition_group', $groupId);
        $controller = $controllerId > 0 ? get_post($controllerId) : null;
        if (!$controller instanceof \WP_Post) {
            return null;
        }

        $optionSlugs = [];
        foreach (explode(',', (string) get_field('condition_option_slugs', $groupId)) as $value) {
            $slug = sanitize_title($value);
            if ($slug !== '') {
                $optionSlugs[] = $slug;
            }
        }

        $groupKey = sanitize_title($controller->post_name);
        if ($groupKey === '' || $optionSlugs === []) {
            return null;
        }

        return new OptionGroupCondition($groupKey, array_values(array_unique($optionSlugs)));
    }

    /**
     * @param array<int, array<string, mixed>> $overrides
     * @return array<string, array<string, mixed>>
     */
    private function indexOverrides(array $overrides): array
    {
        $map = [];
        foreach ($overrides as $row) {
            $slug = isset($row[OptionBindingField::Slug->value]) ? sanitize_title((string) $row[OptionBindingField::Slug->value]) : '';
            if ($slug !== '') {
                $map[$slug] = $row;
            }
        }

        return $map;
    }

    /**
     * @param mixed $rawOptions
     * @param array<string, array<string, mixed>> $overrideMap
     * @param array<int, int> $productIngredientIds
     * @return array<int, ResolvedOption>
     */
    private function mapOptions(mixed $rawOptions, array $overrideMap, SelectionType $selectionType, array $productIngredientIds): array
    {
        if (!is_array($rawOptions)) {
            return [];
        }

        $ingredientDefaultSlug = $this->ingredientDefaultSlug($rawOptions, $selectionType, $productIngredientIds);

        $out = [];
        foreach ($rawOptions as $row) {
            $label = isset($row['label']) ? (string) $row['label'] : '';
            if ($label === '') {
                continue;
            }
            $slug = sanitize_title($label);
            if ($slug === '') {
                continue;
            }

            $override = $overrideMap[$slug] ?? [];

            $availableOverride = isset($override['available_override']) ? (string) $override['available_override'] : '';
            if ($availableOverride === 'unavailable') {
                $available = false;
            } elseif ($availableOverride === 'available') {
                $available = true;
            } else {
                $available = !isset($row['available']) || (bool) $row['available'];
            }

            $priceDelta = (float) ($row['price_delta'] ?? 0);
            $deltaOverride = $override['price_delta_override'] ?? null;
            if ($deltaOverride !== null && $deltaOverride !== '') {
                $priceDelta = (float) $deltaOverride;
            }

            $stockQuantity = null;
            $stockOverride = $override[OptionBindingField::StockQuantity->value] ?? null;
            if ($stockOverride !== null && $stockOverride !== '') {
                $stockQuantity = max(0, (int) $stockOverride);
                if ($stockQuantity === 0) {
                    $available = false;
                }
            }

            $displayLabel = $label;
            if (!empty($override['label_override'])) {
                $displayLabel = (string) $override['label_override'];
            }

            $ingredientTermId = $this->ingredientTermId($row['ingredient'] ?? null);

            $out[] = new ResolvedOption(
                slug: $slug,
                label: $displayLabel,
                description: (string) ($row['description'] ?? ''),
                priceDelta: $priceDelta,
                isDefault: $ingredientDefaultSlug !== null ? ($slug === $ingredientDefaultSlug) : (bool) ($row['is_default'] ?? false),
                available: $available,
                allergenIds: array_map('intval', is_array($row['allergens'] ?? null) ? $row['allergens'] : []),
                stockQuantity: $stockQuantity,
                ingredientTermId: $ingredientTermId,
            );
        }

        return $out;
    }

    /**
     * Determines the option that should be pre-selected based on the product's own
     * ingredient terms. Only applies to single-selection groups; an option opts in by
     * linking an ingredient term (matched by term ID, never by slug or label).
     *
     * @param mixed $rawOptions
     * @param array<int, int> $productIngredientIds
     */
    private function ingredientDefaultSlug(mixed $rawOptions, SelectionType $selectionType, array $productIngredientIds): ?string
    {
        if ($selectionType !== SelectionType::Single || $productIngredientIds === [] || !is_array($rawOptions)) {
            return null;
        }

        foreach ($rawOptions as $row) {
            $label = isset($row['label']) ? (string) $row['label'] : '';
            $slug = sanitize_title($label);
            if ($slug === '') {
                continue;
            }

            $termId = $this->ingredientTermId($row['ingredient'] ?? null);
            if ($termId !== null && in_array($termId, $productIngredientIds, true)) {
                return $slug;
            }
        }

        return null;
    }

    private function ingredientTermId(mixed $value): ?int
    {
        if (is_array($value)) {
            $value = $value[0] ?? null;
        }

        if (is_numeric($value)) {
            $id = (int) $value;

            return $id > 0 ? $id : null;
        }

        return null;
    }
}
