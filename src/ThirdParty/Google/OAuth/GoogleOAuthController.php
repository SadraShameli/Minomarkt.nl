<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\OAuth;

use App\Core\Bootable;
use App\ThirdParty\Google\Http\GoogleRequestFailed;

final readonly class GoogleOAuthController implements Bootable
{
    private const string CAPABILITY = 'manage_options';

    private const string CONNECTED_QUERY = 'mino_google_connected';

    /**
     * @param \Closure(): OAuthClient $client
     */
    public function __construct(private \Closure $client)
    {
    }

    public function boot(): void
    {
        add_action(OAuthAction::Connect->hook(), [$this, 'connect']);
        add_action(OAuthAction::Callback->hook(), [$this, 'callback']);
        add_action('admin_notices', [$this, 'notice']);
    }

    public function connect(): void
    {
        $this->assertAdministrator();
        check_admin_referer(OAuthAction::Connect->value);
        try {
            $url = ($this->client)()->authorizationUrl();
        } catch (GoogleAuthorizationFailed $exception) {
            wp_die(esc_html($exception->getMessage()));
        }
        nocache_headers();
        wp_redirect($url);
        exit;
    }

    public function callback(): void
    {
        $this->assertAdministrator();
        nocache_headers();
        header('Referrer-Policy: no-referrer');
        $code = isset($_GET['code']) && is_string($_GET['code']) ? wp_unslash($_GET['code']) : '';
        $state = isset($_GET['state']) && is_string($_GET['state']) ? sanitize_text_field(wp_unslash($_GET['state'])) : '';
        try {
            ($this->client)()->connect($code, $state);
        } catch (GoogleAuthorizationFailed|GoogleRequestFailed $exception) {
            wp_die(esc_html($exception->getMessage()));
        }
        wp_safe_redirect(add_query_arg(self::CONNECTED_QUERY, '1', OAuthAction::settingsUrl()));
        exit;
    }

    public function notice(): void
    {
        if (current_user_can(self::CAPABILITY) && isset($_GET[self::CONNECTED_QUERY]) && $_GET[self::CONNECTED_QUERY] === '1') {
            printf('<div class="notice notice-success"><p>%s</p></div>', esc_html__('Google is verbonden. De geplande taken gebruiken deze verbinding ook wanneer je bent uitgelogd.', 'minomarkt'));
        }
    }

    private function assertAdministrator(): void
    {
        if (!current_user_can(self::CAPABILITY)) {
            wp_die(esc_html__('Je hebt geen toegang tot de Google-instellingen.', 'minomarkt'), '', ['response' => 403]);
        }
    }
}
