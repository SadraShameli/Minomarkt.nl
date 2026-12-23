<?php

declare(strict_types=1);

namespace App\Product\Availability;

use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\ThirdParty\ACF\PostTypes\PostTypeOptionGroup;

final readonly class AvailabilityCatalog
{
    public const MAX_RESULTS = 10;

    public const OPTIONS_FIELD = 'options';

    public const AVAILABLE_FIELD = 'available';

    /**
     * @return list<AvailabilityTarget>
     */
    public function search(string $term, ?bool $available = null): array
    {
        $needle = self::normalize($term);
        if ($needle === '') {
            return [];
        }

        $leading = [];
        $inner = [];
        foreach ($this->all() as $target) {
            if ($available !== null && $target->available !== $available) {
                continue;
            }

            $position = mb_strpos(self::normalize($target->label), $needle);
            if ($position === 0) {
                $leading[] = $target;
            } elseif ($position !== false) {
                $inner[] = $target;
            }
        }

        return array_slice([...$leading, ...$inner], 0, self::MAX_RESULTS);
    }

    /**
     * @return list<AvailabilityTarget>
     */
    public function unavailable(): array
    {
        return array_values(array_filter(
            $this->all(),
            static fn (AvailabilityTarget $target): bool => !$target->available,
        ));
    }

    public function find(AvailabilityKind $kind, int $postId, int $row): ?AvailabilityTarget
    {
        $post = $postId > 0 ? get_post($postId) : null;
        if (!$post instanceof \WP_Post || $post->post_status !== PostStatus::Publish->value) {
            return null;
        }

        return match ($kind) {
            AvailabilityKind::Product => $post->post_type === PostType::Product->value && $row === 0
                ? $this->productTarget($post)
                : null,
            AvailabilityKind::Option => $post->post_type === PostTypeOptionGroup::$postTypeName
                ? ($this->optionTargets($post)[$row] ?? null)
                : null,
        };
    }

    public function findByKey(string $key): ?AvailabilityTarget
    {
        if (preg_match(AvailabilityTarget::KEY_PATTERN, $key, $matches) !== 1) {
            return null;
        }

        $kind = AvailabilityKind::tryFrom($matches[1]);
        if ($kind === null) {
            return null;
        }

        $target = $this->find($kind, (int) $matches[2], (int) ($matches[3] ?? 0));

        return $target !== null && $target->key() === $key ? $target : null;
    }

    /**
     * @return list<AvailabilityTarget>
     */
    public function all(): array
    {
        $targets = [];

        foreach ($this->publishedPosts(PostType::Product->value) as $post) {
            $target = $this->productTarget($post);
            if ($target !== null) {
                $targets[] = $target;
            }
        }

        foreach ($this->publishedPosts(PostTypeOptionGroup::$postTypeName) as $post) {
            foreach ($this->optionTargets($post) as $target) {
                $targets[] = $target;
            }
        }

        return $targets;
    }

    /**
     * @return array<int, \WP_Post>
     */
    private function publishedPosts(string $postType): array
    {
        return get_posts([
            'post_type' => $postType,
            'post_status' => PostStatus::Publish->value,
            'posts_per_page' => -1,
            'orderby' => 'title',
            'order' => 'ASC',
        ]);
    }

    private function productTarget(\WP_Post $post): ?AvailabilityTarget
    {
        $product = wc_get_product($post->ID);
        if (!$product instanceof \WC_Product) {
            return null;
        }

        $label = trim($product->get_name());
        if ($label === '') {
            return null;
        }

        return new AvailabilityTarget(
            kind: AvailabilityKind::Product,
            postId: $post->ID,
            row: 0,
            label: $label,
            context: __('product', 'minomarkt'),
            available: $product->is_in_stock(),
            manualBlock: AvailabilityTarget::productBlock($product),
        );
    }

    /**
     * @return array<int, AvailabilityTarget>
     */
    private function optionTargets(\WP_Post $group): array
    {
        $rows = get_field(self::OPTIONS_FIELD, $group->ID);
        if (!is_array($rows)) {
            return [];
        }

        $context = $this->groupTitle($group);
        $targets = [];
        foreach (array_values($rows) as $row => $values) {
            if (!is_array($values)) {
                continue;
            }

            $label = trim((string) ($values['label'] ?? ''));
            if ($label === '' || sanitize_title($label) === '') {
                continue;
            }

            $targets[$row] = new AvailabilityTarget(
                kind: AvailabilityKind::Option,
                postId: $group->ID,
                row: $row,
                label: $label,
                context: $context,
                available: !isset($values[self::AVAILABLE_FIELD]) || (bool) $values[self::AVAILABLE_FIELD],
            );
        }

        return $targets;
    }

    private function groupTitle(\WP_Post $group): string
    {
        $title = trim((string) get_field('title', $group->ID));
        if ($title === '') {
            $title = trim($group->post_title);
        }

        return $title !== '' ? $title : __('optie', 'minomarkt');
    }

    private static function normalize(string $value): string
    {
        return trim((string) preg_replace('/\s+/u', ' ', mb_strtolower(remove_accents($value))));
    }
}
