<?php

declare(strict_types=1);

namespace App\Core;

final class Enqueues implements Bootable
{
    public const string APP_SCRIPT_HANDLE = 'mino-scripts';
    public const string SECTION_STYLES = 'mino-sections';
    private const string PAGE_PARTS = 'mino-page-parts';
    /** @var list<StorefrontPage> */
    private const array PAGES_WITHOUT_PARTS = [
        StorefrontPage::Account, StorefrontPage::Home, StorefrontPage::Missing, StorefrontPage::Legal, StorefrontPage::Notice,
    ];
    /** @var list<StorefrontPage> */
    private const array STYLED_PAGES = [
        StorefrontPage::Catalogue, StorefrontPage::Menu, StorefrontPage::Cart, StorefrontPage::Checkout, StorefrontPage::Account,
        StorefrontPage::Home, StorefrontPage::Missing, StorefrontPage::Legal, StorefrontPage::Store, StorefrontPage::About,
        StorefrontPage::Contact, StorefrontPage::Catering, StorefrontPage::KnowledgeBase, StorefrontPage::Article,
        StorefrontPage::Bundle, StorefrontPage::Bundles, StorefrontPage::Welcome, StorefrontPage::Product,
        StorefrontPage::Search, StorefrontPage::Notice, StorefrontPage::Display, StorefrontPage::Page,
    ];
    /** @var list<string> */
    private const array WOO_STYLES = [
        'woocommerce-general', 'woocommerce-layout', 'woocommerce-smallscreen', 'woocommerce-inline', 'select2',
    ];
    /** @var list<string> */
    private const array REPLACED_WOO_SCRIPTS = [
        'wc-add-to-cart', 'wc-cart', 'wc-single-product', 'wc-lost-password', 'wc-password-strength-meter', 'selectWoo',
    ];
    /** @var list<string> */
    private const array CHECKOUT_FORM_SCRIPTS = ['woocommerce', 'wc-checkout'];
    /** @var list<string> */
    private const array CORE_BLOCK_STYLES = ['wp-block-library', 'global-styles'];
    private const string CORE_BLOCK = '/<!-- wp:(?!acf\/)/';
    private const string APP_STYLES = 'assets/styles/app.scss';
    private const string DISPLAY_FONT_LATIN = '/gabarito-latin-';
    private const string DISPLAY_FONT_EXTENDED = '/gabarito-latin-ext-';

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
        add_action('wp_head', [$this, 'preloadFonts'], 2);
        add_action('wp_enqueue_scripts', [$this, 'limitWooAssets'], 100);
        add_action('wp_enqueue_scripts', [$this, 'limitBlockStyles'], 100);
    }

    /**
     * @throws \Exception
     */
    public function enqueueStylesAndScripts(): void
    {
        if (is_admin() && wp_should_load_block_editor_scripts_and_styles()) {
            return;
        }

        $filename = $this->vite->asset(self::APP_STYLES);
        wp_enqueue_style('mino-styles', $filename, [], null);
        wp_enqueue_style('mino-header-bar', $this->vite->asset('assets/styles/header-bar.scss'), ['mino-styles'], null);
        wp_enqueue_style('mino-controls', $this->vite->asset('assets/styles/controls.scss'), ['mino-styles'], null);

        wp_register_style(self::PAGE_PARTS, $this->vite->asset('assets/styles/page-parts.scss'), ['mino-styles', 'mino-header-bar', 'mino-controls'], null);
        foreach (self::STYLED_PAGES as $page) {
            if (is_admin() || $page->isPresent()) {
                $needed = in_array($page, self::PAGES_WITHOUT_PARTS, true) ? 'mino-styles' : self::PAGE_PARTS;
                wp_enqueue_style('mino-' . $page->value, $this->vite->asset('assets/styles/' . $page->value . '.scss'), [$needed], null);
            }
        }

        wp_register_style(self::SECTION_STYLES, $this->vite->asset('assets/styles/sections.scss'), ['mino-styles'], null);
        if (is_admin()) {
            wp_enqueue_style(self::SECTION_STYLES);
        }

        $filename = $this->vite->asset('assets/scripts/app.ts');
        wp_enqueue_script(self::APP_SCRIPT_HANDLE, $filename, [], null, true);
    }

    public function preloadFonts(): void
    {
        foreach ($this->vite->preloads(self::APP_STYLES) as $preload) {
            if ($preload->as === 'font' && $this->isFirstScreenFont($preload->href)) {
                echo $preload->tag(), "\n";
            }
        }
    }

    private function isFirstScreenFont(string $href): bool
    {
        return str_contains($href, self::DISPLAY_FONT_LATIN) && !str_contains($href, self::DISPLAY_FONT_EXTENDED);
    }

    public function limitWooAssets(): void
    {
        if (!WooContext::isAvailable() || is_admin() || is_customize_preview() || $this->hasWooContent()) {
            return;
        }

        remove_action('wp_head', 'wc_gallery_noscript');
        array_map(wp_dequeue_style(...), self::WOO_STYLES);
        array_map(wp_dequeue_script(...), self::REPLACED_WOO_SCRIPTS);
        if (!is_checkout() || is_order_received_page()) {
            array_map(wp_dequeue_script(...), self::CHECKOUT_FORM_SCRIPTS);
        }
    }

    private function hasWooContent(): bool
    {
        $content = is_singular() ? (string) get_post()?->post_content : '';

        return str_contains($content, '[woocommerce') || str_contains($content, '[product')
            || str_contains($content, '[add_to_cart') || str_contains($content, 'wp:woocommerce/');
    }

    public function limitBlockStyles(): void
    {
        if (is_admin() || (is_singular() && preg_match(self::CORE_BLOCK, (string) get_post()?->post_content) === 1)) {
            return;
        }

        array_map(wp_dequeue_style(...), self::CORE_BLOCK_STYLES);
        remove_action('wp_footer', 'wp_enqueue_global_styles', 1);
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
