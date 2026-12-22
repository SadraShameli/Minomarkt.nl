<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Helpers\AccountLoginContext;
use App\ThirdParty\Account\View\AccountNavigation;
use App\ThirdParty\Account\View\NavigationItem;
use App\ThirdParty\Account\View\NavigationLabel;
use Timber\Timber;

final class AccountController
{
    public const QUERY_SECTION = 'account_section';

    public const QUERY_SUBPATH = 'account_subpath';

    public function __construct(private readonly AccountRegistry $registry)
    {
        add_action('init', [$this, 'bootstrapSections'], 5);
        add_action('init', [$this, 'registerRewrites'], 10);
        add_action('init', [$this, 'hijackShortcode'], 999);
        add_filter('query_vars', [$this, 'addQueryVars']);
        add_filter('woocommerce_logout_default_redirect_url', static fn (): string => (string) wc_get_page_permalink('myaccount'));
        add_filter('woocommerce_get_endpoint_url', [$this, 'rewriteEndpointUrl'], 10, 4);
        add_filter('woocommerce_login_redirect', [$this, 'redirectAfterAuth']);
        add_filter('woocommerce_registration_redirect', [$this, 'redirectAfterAuth']);
        add_action('after_switch_theme', static function (): void {
            flush_rewrite_rules();
        });
        add_action('admin_init', [$this, 'maybeFlushOnDirty']);
    }

    public function redirectAfterAuth(string $redirect): string
    {
        $return = MagicLinkReturn::fromRequest();

        return $return === MagicLinkReturn::Dashboard ? $redirect : $return->url();
    }

    public function bootstrapSections(): void
    {
        foreach ($this->registry->all() as $section) {
            $section->bootstrap();
        }
    }

    public function registerRewrites(): void
    {
        $slug = $this->accountPageSlug();
        if ($slug === '') {
            return;
        }

        add_rewrite_rule(
            '^' . preg_quote($slug, '/') . '/([^/]+)/(.+?)/?$',
            'index.php?pagename=' . $slug . '&' . self::QUERY_SECTION . '=$matches[1]&' . self::QUERY_SUBPATH . '=$matches[2]',
            'top',
        );
        add_rewrite_rule(
            '^' . preg_quote($slug, '/') . '/([^/]+)/?$',
            'index.php?pagename=' . $slug . '&' . self::QUERY_SECTION . '=$matches[1]',
            'top',
        );
    }

    public function maybeFlushOnDirty(): void
    {
        if (get_option('mino_account_rewrites_v2') === '1') {
            return;
        }
        flush_rewrite_rules();
        update_option('mino_account_rewrites_v2', '1', false);
    }

    /**
     * @param array<int, string> $vars
     * @return array<int, string>
     */
    public function addQueryVars(array $vars): array
    {
        $vars[] = self::QUERY_SECTION;
        $vars[] = self::QUERY_SUBPATH;

        return $vars;
    }

    public function hijackShortcode(): void
    {
        add_shortcode('woocommerce_my_account', [$this, 'renderShortcode']);
    }

    /**
     * @param array<string, mixed>|string $atts
     */
    public function renderShortcode($atts = []): string
    {
        if (isset($_GET['password-reset']) && function_exists('wc_add_notice')) {
            wc_add_notice(__('Je wachtwoord is gewijzigd.', 'minomarkt'), 'success');
        }

        $requested = get_query_var(self::QUERY_SECTION);
        $slug = is_string($requested) ? $requested : '';
        if ($slug !== '' && $slug === $this->lostPasswordSlug()) {
            return $this->renderLostPasswordForm();
        }

        if (!is_user_logged_in()) {
            return $this->renderLoginShell();
        }

        $section = $this->resolveSection($slug);
        $page = $section->render($this->resolveSubpath());

        return $page->render($this->navigation($section), $this->notices());
    }

    private function notices(): string
    {
        $this->dedupeWcNotices();
        ob_start();
        if (function_exists('wc_print_notices')) {
            wc_print_notices();
        }

        return trim((string) ob_get_clean());
    }

    private function dedupeWcNotices(): void
    {
        if (!function_exists('WC') || !WC()->session) {
            return;
        }

        $notices = WC()->session->get('wc_notices', []);
        if (!is_array($notices) || $notices === []) {
            return;
        }

        $changed = false;
        foreach ($notices as $type => $items) {
            if (!is_array($items)) {
                continue;
            }
            $seen = [];
            $deduped = [];
            foreach ($items as $item) {
                $message = is_array($item) ? (string) ($item['notice'] ?? '') : (string) $item;
                if (isset($seen[$message])) {
                    $changed = true;
                    continue;
                }
                $seen[$message] = true;
                $deduped[] = $item;
            }
            $notices[$type] = $deduped;
        }

        if ($changed) {
            WC()->session->set('wc_notices', $notices);
        }
    }

    public function rewriteEndpointUrl(string $url, string $endpoint, mixed $value, string $permalink): string
    {
        $map = $this->endpointSlugMap();

        if (!isset($map[$endpoint])) {
            return $url;
        }

        $base = trailingslashit($permalink !== '' ? $permalink : (string) wc_get_page_permalink('myaccount'));
        $rewritten = $base . $map[$endpoint] . '/';

        $valueStr = is_scalar($value) ? trim((string) $value, '/') : '';
        if ($valueStr !== '') {
            $rewritten .= $valueStr . '/';
        }

        return $rewritten;
    }

    /**
     * @return array<string, string>
     */
    private function endpointSlugMap(): array
    {
        static $map = null;
        if ($map !== null) {
            return $map;
        }

        $map = [];
        if (!function_exists('WC') || !WC()->query) {
            return $map;
        }

        $queryVars = WC()->query->get_query_vars();

        foreach ($this->registry->all() as $section) {
            $wcKey = $section->wcEndpoint();
            if ($wcKey === '') {
                continue;
            }
            $wcSlug = (string) ($queryVars[$wcKey] ?? $wcKey);
            if ($wcSlug === '') {
                continue;
            }
            $map[$wcSlug] = $section->slug();
        }

        return $map;
    }

    public function urlFor(string $sectionSlug, string $subpath = ''): string
    {
        $root = trailingslashit((string) wc_get_page_permalink('myaccount'));
        if ($sectionSlug === '') {
            return $root;
        }
        $url = $root . $sectionSlug . '/';
        if ($subpath !== '') {
            $url .= trim($subpath, '/') . '/';
        }

        return $url;
    }

    private function canAccess(AccountSectionInterface $section): bool
    {
        $capability = $section->capability();

        return $capability === '' || current_user_can($capability);
    }

    private function resolveSection(string $slug): AccountSectionInterface
    {
        $section = $this->registry->find($slug);
        if ($section !== null && $this->canAccess($section)) {
            return $section;
        }

        if ($slug !== '' && function_exists('wc_add_notice')) {
            wc_add_notice(__('Deze pagina bestaat niet. Hier is je overzicht.', 'minomarkt'), 'notice');
        }

        $dashboard = $this->registry->find('');
        if ($dashboard !== null) {
            return $dashboard;
        }

        $all = $this->registry->all();
        if ($all === []) {
            throw new \RuntimeException('AccountRegistry is empty — no sections registered.');
        }

        return $all[0];
    }

    private function resolveSubpath(): string
    {
        $sub = (string) get_query_var(self::QUERY_SUBPATH);

        return trim($sub, '/');
    }

    private function accountPageSlug(): string
    {
        $pageId = (int) wc_get_page_id('myaccount');
        if ($pageId <= 0) {
            return '';
        }
        $page = get_post($pageId);
        if (!$page instanceof \WP_Post) {
            return '';
        }

        return (string) $page->post_name;
    }

    private function navigation(AccountSectionInterface $current): AccountNavigation
    {
        $parentSlug = $current->navParentSlug() !== '' ? $current->navParentSlug() : $current->slug();
        $accessible = array_values(array_filter($this->registry->all(), $this->canAccess(...)));
        $tabs = array_values(array_filter(
            $accessible,
            static fn (AccountSectionInterface $section): bool => $section->placement() === SectionPlacement::Tab && $section->navParentSlug() === $parentSlug,
        ));
        $parent = $this->registry->find($parentSlug);

        return new AccountNavigation(
            array_map(
                fn (AccountSectionInterface $section): NavigationItem => $this->navigationItem($section, $current, $section->navigationLabel(), $section->slug() === $parentSlug),
                array_values(array_filter(
                    $accessible,
                    static fn (AccountSectionInterface $section): bool => $section->placement() === SectionPlacement::Navigation,
                )),
            ),
            $parent === null || $tabs === [] ? [] : array_map(
                fn (AccountSectionInterface $section): NavigationItem => $this->navigationItem($section, $current, new NavigationLabel($section->label()), $section === $current),
                [$parent, ...$tabs],
            ),
            (string) wc_logout_url((string) wc_get_page_permalink('myaccount')),
        );
    }

    private function navigationItem(AccountSectionInterface $section, AccountSectionInterface $current, NavigationLabel $label, bool $isActive): NavigationItem
    {
        return new NavigationItem($label, $section->icon(), $this->urlFor($section->slug()), $isActive, $section === $current);
    }

    private function renderLoginShell(): string
    {
        return (string) Timber::compile('blocks/account-dashboard.twig', AccountLoginContext::build());
    }

    private function renderLostPasswordForm(): string
    {
        ob_start();
        \WC_Shortcode_My_Account::lost_password();

        return (string) ob_get_clean();
    }

    private function lostPasswordSlug(): string
    {
        if (!function_exists('WC') || !WC()->query) {
            return 'lost-password';
        }

        $vars = WC()->query->get_query_vars();

        return (string) ($vars['lost-password'] ?? 'lost-password');
    }
}
