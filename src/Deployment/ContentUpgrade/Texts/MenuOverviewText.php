<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

use App\Helpers\NavigationOverview;

final readonly class MenuOverviewText implements TextPlace
{
    public function __construct(
        private string $menu,
        private int $pageId,
    ) {
    }

    public function label(): string
    {
        return sprintf('menu/%s %s %d', $this->menu, NavigationOverview::FIELD, $this->pageId);
    }

    public function read(): ?string
    {
        $item = $this->item();
        $text = $item === null ? null : get_post_meta($item->ID, NavigationOverview::FIELD, true);

        return is_string($text) ? $text : null;
    }

    public function write(string $text): void
    {
        $item = $this->item() ?? throw new \RuntimeException(sprintf('The menu "%s" has no link to page %d.', $this->menu, $this->pageId));
        if (update_post_meta($item->ID, NavigationOverview::FIELD, wp_slash($text)) === false) {
            throw new \RuntimeException(sprintf('"%s" was not saved.', $this->label()));
        }
    }

    private function item(): ?\WP_Post
    {
        $menu = wp_get_nav_menu_object($this->menu);
        $ids = $menu === false ? [] : get_objects_in_term($menu->term_id, 'nav_menu');

        return array_find(
            array_filter(array_map(get_post(...), is_array($ids) ? array_map(intval(...), $ids) : [])),
            fn (\WP_Post $item): bool => $this->pageId > 0
                && get_post_meta($item->ID, '_menu_item_type', true) === 'post_type'
                && (int) get_post_meta($item->ID, '_menu_item_object_id', true) === $this->pageId,
        );
    }
}
