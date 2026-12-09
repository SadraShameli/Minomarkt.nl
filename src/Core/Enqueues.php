<?php

declare(strict_types=1);

namespace App\Core;

final class Enqueues implements Bootable
{
    public const string APP_SCRIPT_HANDLE = 'mino-scripts';

    public function __construct(private readonly Vite $vite)
    {
    }

    /**
     * @throws \Exception
     */
    public function boot(): void
    {
        $this->vite->initialize();

        add_action('enqueue_block_assets', [$this, 'enqueueStylesAndScripts']);
        add_action('admin_enqueue_scripts', [$this, 'enqueueAdminStylesAndScripts']);
        add_action('login_enqueue_scripts', [$this, 'enqueueWordPressStyles']);
        add_filter('script_loader_tag', [$this, 'moduleScriptTag'], 10, 2);
    }

    /**
     * @throws \Exception
     */
    public function enqueueStylesAndScripts(): void
    {
        if (is_admin() && wp_should_load_block_editor_scripts_and_styles()) {
            return;
        }

        $filename = $this->vite->asset('assets/styles/app.scss');
        wp_enqueue_style('mino-styles', $filename, [], null);

        $filename = $this->vite->asset('assets/scripts/app.ts');
        wp_enqueue_script(self::APP_SCRIPT_HANDLE, $filename, [], null, true);
    }

    public function moduleScriptTag(string $tag, string $handle): string
    {
        if ($handle !== self::APP_SCRIPT_HANDLE) {
            return $tag;
        }

        $processor = new \WP_HTML_Tag_Processor($tag);

        while ($processor->next_tag(['tag_name' => 'SCRIPT'])) {
            if ($processor->get_attribute('id') === self::APP_SCRIPT_HANDLE . '-js') {
                $processor->set_attribute('type', 'module');
                break;
            }
        }

        return $processor->get_updated_html();
    }

    /**
     * @throws \Exception
     */
    public function enqueueAdminStylesAndScripts(): void
    {
        $this->enqueueWordPressStyles();
        $filename = $this->vite->asset('assets/admin/admin-style.scss');
        wp_enqueue_style('mino-admin-styles', $filename, [], null);

        $filename = $this->vite->asset('assets/admin/admin-script.ts');
        wp_enqueue_script_module('mino-admin-scripts', $filename, [], null);
    }

    public function enqueueWordPressStyles(): void
    {
        wp_enqueue_style('mino-wordpress-styles', $this->vite->asset('assets/styles/wordpress.scss'), ['buttons'], null);
    }
}
