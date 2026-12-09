<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\ThirdParty\Notifications\Emails\EmailBrand;
use Timber\Timber;

final class MagicLink implements Bootable
{
    public const QUERY_PARAM = 'mino_auth';

    public const TOKEN_TTL_MINUTES = 15;

    public function boot(): void
    {
        add_action('mino_magic_link_issue', [$this, 'issueForUser'], 10, 2);
        add_action('mino_magic_link_request', [$this, 'issueForEmail'], 10, 1);
        add_action('init', [$this, 'maybeConsumeToken'], 1);
        add_action('admin_post_nopriv_mino_magic_link_request', [$this, 'handleFormSubmit']);
        add_action('admin_post_mino_magic_link_request', [$this, 'handleFormSubmit']);
        add_action('woocommerce_before_customer_login_form', [$this, 'renderNotice']);
    }

    public function handleFormSubmit(): void
    {
        check_admin_referer('mino_magic_link_request');

        $rawReturn = $_POST['mino_magic_return'] ?? '';
        $return = MagicLinkReturn::tryFrom(is_string($rawReturn) ? sanitize_key(wp_unslash($rawReturn)) : '') ?? MagicLinkReturn::Dashboard;

        $email = sanitize_email((string) wp_unslash($_POST['mino_magic_email'] ?? ''));
        if ($email !== '' && !FixedWindowLimiter::tooManyRequests(RateLimitScope::MagicLinkIp, ClientAddress::forRateLimiting())) {
            $this->deferIssueForEmail($email, 'login_request', $return);
        }

        if ($return === MagicLinkReturn::Checkout) {
            wc_load_cart();
            wc_add_notice(
                __('Als dit e-mailadres bij ons bekend is, ontvang je binnen een minuut een inloglink. Open de link in deze browser, dan blijft je winkelmandje bewaard.', 'minomarkt'),
                'success',
            );
            wp_safe_redirect(wc_get_checkout_url());
            exit;
        }

        wp_safe_redirect(add_query_arg('mino_magic_sent', '1', wc_get_page_permalink('myaccount')));
        exit;
    }

    /**
     * @return array{actionUrl: string, nonceField: string, returnTo: string}
     */
    public static function requestFormContext(MagicLinkReturn $return): array
    {
        return [
            'actionUrl' => admin_url('admin-post.php'),
            'nonceField' => wp_nonce_field('mino_magic_link_request', '_wpnonce', true, false),
            'returnTo' => $return->value,
        ];
    }

    public function renderNotice(): void
    {
        if (!empty($_GET['mino_magic_sent'])) {
            wc_print_notice(
                __('Als dit e-mailadres bij ons bekend is ontvang je binnen een minuut een inloglink.', 'minomarkt'),
                'success',
            );
        }

        $error = isset($_GET['mino_auth_error']) ? sanitize_key((string) $_GET['mino_auth_error']) : '';
        $authError = AuthError::tryFrom($error);
        if ($authError !== null) {
            wc_print_notice($this->errorMessage($authError), 'error');
        }
    }

    public function issueForUser(int $userId, string $reason = 'manual', MagicLinkReturn $return = MagicLinkReturn::Dashboard): void
    {
        $user = get_user_by('id', $userId);
        if (!$user instanceof \WP_User) {
            return;
        }

        $token = $this->createToken($userId, $reason, $return);
        if ($token === null) {
            return;
        }

        $this->sendEmail($user, $token, $reason);
    }

    public function issueForEmail(string $email, string $reason = 'login_request', MagicLinkReturn $return = MagicLinkReturn::Dashboard): void
    {
        $email = sanitize_email($email);
        if ($email === '' || !is_email($email)) {
            return;
        }

        if (!$this->withinRateLimit($email)) {
            return;
        }

        $user = get_user_by('email', $email);
        if (!$user instanceof \WP_User) {
            return;
        }

        $this->issueForUser((int) $user->ID, $reason, $return);
    }

    private function deferIssueForEmail(string $email, string $reason, MagicLinkReturn $return): void
    {
        add_action('shutdown', function () use ($email, $reason, $return): void {
            self::finishResponse();
            $this->issueForEmail($email, $reason, $return);
        });
    }

    private static function finishResponse(): void
    {
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        } elseif (function_exists('litespeed_finish_request')) {
            litespeed_finish_request();
        }
    }

    public function maybeConsumeToken(): void
    {
        if (!isset($_GET[self::QUERY_PARAM])) {
            return;
        }

        nocache_headers();
        header('Referrer-Policy: no-referrer');

        $token = sanitize_text_field((string) wp_unslash($_GET[self::QUERY_PARAM]));
        if ($token === '' || strlen($token) !== 64 || !ctype_xdigit($token)) {
            $this->redirectWithError(AuthError::Invalid);
            return;
        }

        $store = Cache::for(CacheGroup::MagicToken);
        $suffix = hash('sha256', $token);
        $payload = $store->get($suffix);
        if (!is_array($payload) || empty($payload['user_id'])) {
            $this->redirectWithError(AuthError::Invalid);
            return;
        }

        $store->delete($suffix);

        $rawReturn = $payload['return'] ?? '';
        $return = MagicLinkReturn::tryFrom(is_string($rawReturn) ? $rawReturn : '') ?? MagicLinkReturn::Dashboard;

        if (is_user_logged_in()) {
            wp_logout();
        }
        if ($return !== MagicLinkReturn::Checkout && function_exists('WC') && WC()->session instanceof \WC_Session_Handler) {
            WC()->session->destroy_session();
        }

        wp_set_current_user((int) $payload['user_id']);
        wp_set_auth_cookie((int) $payload['user_id'], false);

        $redirect = $return === MagicLinkReturn::Dashboard
            ? add_query_arg('mino_auth_ok', '1', $return->url())
            : $return->url();

        wp_safe_redirect($redirect);
        exit;
    }

    private function createToken(int $userId, string $reason, MagicLinkReturn $return): ?string
    {
        $token = bin2hex(random_bytes(32));

        $stored = Cache::for(CacheGroup::MagicToken, self::TOKEN_TTL_MINUTES * MINUTE_IN_SECONDS)->set(
            hash('sha256', $token),
            [
                'user_id' => $userId,
                'reason' => substr($reason, 0, 64),
                'return' => $return->value,
            ],
        );

        return $stored ? $token : null;
    }

    private function sendEmail(\WP_User $user, string $token, string $reason): void
    {
        $url = add_query_arg(self::QUERY_PARAM, $token, home_url('/'));
        $subject = __('Je inloglink', 'minomarkt');

        $intro = $reason === 'account_created_at_checkout'
            ? __('Welkom! We hebben een account voor je aangemaakt. Klik op de knop hieronder om in te loggen.', 'minomarkt')
            : __('Klik op de knop hieronder om in te loggen op je Mino Markt account.', 'minomarkt');

        $body = (string) Timber::compile('emails/magic-link.twig', array_merge(EmailBrand::context(), [
            'heading' => __('Je inloglink', 'minomarkt'),
            'intro' => $intro,
            'url' => esc_url($url),
            'expiry_notice' => sprintf(
                /* translators: %d: token TTL in minutes */
                __('Deze link verloopt over %d minuten en werkt eenmalig.', 'minomarkt'),
                self::TOKEN_TTL_MINUTES,
            ),
        ]));

        wp_mail(
            $user->user_email,
            $subject,
            $body,
            ['Content-Type: text/html; charset=UTF-8'],
        );
    }

    private function withinRateLimit(string $email): bool
    {
        return !FixedWindowLimiter::tooManyRequests(RateLimitScope::MagicLinkEmail, strtolower($email));
    }

    private function redirectWithError(AuthError $code): void
    {
        if (is_user_logged_in() && function_exists('wc_add_notice')) {
            wc_add_notice($this->errorMessage($code), 'error');
            wp_safe_redirect(wc_get_page_permalink('myaccount'));
            exit;
        }

        $url = add_query_arg('mino_auth_error', $code->value, wc_get_page_permalink('myaccount'));
        wp_safe_redirect($url);
        exit;
    }

    private function errorMessage(AuthError $code): string
    {
        return match ($code) {
            AuthError::Expired => __('Deze inloglink is verlopen. Vraag een nieuwe aan.', 'minomarkt'),
            AuthError::Invalid => __('Deze inloglink is ongeldig of al gebruikt.', 'minomarkt'),
        };
    }
}
