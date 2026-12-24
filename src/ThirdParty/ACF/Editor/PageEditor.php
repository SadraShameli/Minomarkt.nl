<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Editor;

use App\Core\Bootable;
use App\Core\StorefrontPage;
use App\Homepage\HomeContext;
use App\Pages\PageBlock;
use App\ThirdParty\ACF\Blocks\BlockSplitContent;

final class PageEditor implements Bootable
{
    private const string KEY_PREFIX = 'field_block-';

    private const string HIDDEN_STYLE = 'display: none;';

    private const string TAB = 'tab';

    /** @var array<int, array<string, true>> */
    private array $unused = [];

    public function boot(): void
    {
        if (!is_admin()) {
            return;
        }

        add_filter('acf/pre_render_fields', [$this, 'hideShopPart'], 10, 2);
        add_filter('acf/prepare_field', [$this, 'prepare']);
    }

    /**
     * @param array<array-key, mixed> $fields
     * @return array<array-key, mixed>
     */
    public function hideShopPart(array $fields, int|string $blockId): array
    {
        $isShown = is_string($blockId) && array_any($fields, static fn (mixed $field): bool => is_array($field) && ($field['key'] ?? '') === BlockSplitContent::fieldKey('title'));
        if (!$isShown || EditedPage::of(get_post()) !== StorefrontPage::Home) {
            return $fields;
        }

        $block = PageBlock::rendered(BlockSplitContent::blockTypeName(), $blockId);
        if ($block->link('button_link')->url === '' || HomeContext::isCatering($block)) {
            return $fields;
        }

        return array_map(
            static fn (mixed $field): mixed => is_array($field) && in_array($field['key'] ?? '', UnusedFields::keysOfShopPart(), true) ? self::hidden($field) : $field,
            $fields,
        );
    }

    /**
     * @param array<string, mixed>|false $field
     * @return array<string, mixed>|false
     */
    public function prepare(array|false $field): array|false
    {
        $key = is_array($field) ? (string) ($field['key'] ?? '') : '';
        if ($field === false || !str_starts_with($key, self::KEY_PREFIX)) {
            return $field;
        }

        $post = get_post();
        $page = EditedPage::of($post);
        $unused = $this->unused[$post->ID ?? 0] ??= array_fill_keys(UnusedFields::keysOn($page), true);
        if (isset($unused[$key])) {
            return ($field['type'] ?? '') === self::TAB ? false : self::hidden($field);
        }

        $field['instructions'] = FieldNotes::on($page)[$key] ?? $field['instructions'] ?? '';

        return $field;
    }

    /**
     * @param array<string, mixed> $field
     * @return array<string, mixed>
     */
    private static function hidden(array $field): array
    {
        $wrapper = is_array($field['wrapper'] ?? null) ? $field['wrapper'] : [];

        return [...$field, 'wrapper' => [...$wrapper, 'style' => self::HIDDEN_STYLE], 'required' => 0, 'conditional_logic' => 0];
    }
}
