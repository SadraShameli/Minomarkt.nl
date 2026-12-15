<?php

declare(strict_types=1);

namespace App\Core;

final class EmojiScripts implements Bootable
{
    private const int DETECTION_SCRIPT_PRIORITY = 7;

    public function boot(): void
    {
        remove_action('wp_head', 'print_emoji_detection_script', self::DETECTION_SCRIPT_PRIORITY);
        remove_action('wp_enqueue_scripts', 'wp_enqueue_emoji_styles');
        remove_action('wp_print_styles', 'print_emoji_styles');
        remove_action('embed_head', 'print_emoji_detection_script');
        remove_action('enqueue_embed_scripts', 'wp_enqueue_emoji_styles');
        remove_action('init', 'smilies_init', 5);
        remove_filter('the_content_feed', 'wp_staticize_emoji');
        remove_filter('comment_text_rss', 'wp_staticize_emoji');
        remove_filter('wp_mail', 'wp_staticize_emoji_for_email');

        add_action('admin_init', [$this, 'detachAdmin']);
        add_filter('pre_option_use_smilies', '__return_zero');
        add_filter('emoji_svg_url', '__return_false');
        add_filter('tiny_mce_plugins', [$this, 'editorPlugins']);
        add_filter('teeny_mce_plugins', [$this, 'editorPlugins']);
    }

    public function detachAdmin(): void
    {
        remove_action('admin_print_scripts', 'print_emoji_detection_script');
        remove_action('admin_enqueue_scripts', 'wp_enqueue_emoji_styles');
        remove_action('admin_print_styles', 'print_emoji_styles');
    }

    /**
     * @param list<string> $plugins
     * @return list<string>
     */
    public function editorPlugins(array $plugins): array
    {
        return array_values(array_diff($plugins, ['wpemoji']));
    }
}
