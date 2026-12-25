<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

use App\Core\Content\PageText;

final readonly class MenuItemText implements TextPlace
{
    public function __construct(
        private string $menu,
        private string $title,
    ) {
    }

    public function label(): string
    {
        return sprintf('menu/%s "%s"', $this->menu, $this->title);
    }

    public function read(): ?string
    {
        return $this->item()?->post_title;
    }

    public function write(string $text): void
    {
        $item = $this->item() ?? throw new \RuntimeException(sprintf('The menu "%s" has no "%s".', $this->menu, $this->title));
        PageText::save($item, PostField::Title->with($text));
    }

    private function item(): ?\WP_Post
    {
        $menu = wp_get_nav_menu_object($this->menu);
        $ids = $menu === false ? [] : get_objects_in_term($menu->term_id, 'nav_menu');

        return array_find(
            array_filter(array_map(get_post(...), is_array($ids) ? array_map(intval(...), $ids) : [])),
            fn (\WP_Post $item): bool => $item->post_title === $this->title,
        );
    }
}
