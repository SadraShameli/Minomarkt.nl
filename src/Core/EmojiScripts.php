<?php

declare(strict_types=1);

namespace App\Core;

final class EmojiScripts implements Bootable
{
    private const int DETECTION_SCRIPT_PRIORITY = 7;

    public function boot(): void
    {
        add_action('init', [$this, 'detach']);
    }

    public function detach(): void
    {
        remove_action('wp_head', 'print_emoji_detection_script', self::DETECTION_SCRIPT_PRIORITY);
        remove_action('wp_enqueue_scripts', 'wp_enqueue_emoji_styles');
        remove_action('wp_print_styles', 'print_emoji_styles');
    }
}
