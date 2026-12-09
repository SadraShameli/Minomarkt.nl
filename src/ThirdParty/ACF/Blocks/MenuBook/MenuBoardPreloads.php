<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

use App\Core\Bootable;
use App\Core\Vite;
use App\ThirdParty\ACF\Blocks\BlockMenuBoard;

final class MenuBoardPreloads implements Bootable
{
    private const string ENTRY = 'assets/scripts/menu-book-tv/mount.tsx';

    private const int HEAD_PRIORITY = 2;

    public function __construct(private readonly Vite $vite)
    {
    }

    public function boot(): void
    {
        add_action('wp_head', [$this, 'print'], self::HEAD_PRIORITY);
    }

    public function print(): void
    {
        if (!is_singular() || !has_block(BlockMenuBoard::blockTypeName(), get_post())) {
            return;
        }

        foreach ($this->vite->preloads(self::ENTRY) as $preload) {
            echo $preload->tag(), "\n";
        }
    }
}
