<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Feedback\FormReply;
use App\Core\Feedback\SessionNotices;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Customer\GeneratedPassword;
use App\Customer\Identity\VerifiedCustomerIdentity;
use App\Helpers\AccountLoginContext;
use App\Helpers\Toast;
use App\ThirdParty\Notifications\Emails\EmailBrand;
use Timber\Timber;

final class MagicLink implements Bootable
{
    public const QUERY_PARAM = 'mino_auth';

    public const string SENT_PARAM = 'mino_magic_sent';

    public const string REQUEST = 'mino_magic_link_request';

    public const TOKEN_TTL_MINUTES = 15;

    public function __construct(private readonly FederatedCustomerRegistration $registration)
    {
    }

    public function boot(): void
    {
        add_action('mino_magic_link_issue', [$this, 'issueForUser'], 10, 2);
        add_action('mino_magic_link_request', [$this, 'issueForEmail'], 10, 1);
        add_action('init', [$this, 'maybeConsumeToken'], 1);
        add_action('template_redirect', [$this, 'handleRequest'], 5);
        add_action('woocommerce_before_customer_login_form', [$this, 'renderNotice']);
    }

    public function handleRequest(): void
    {
        if (!AccountFormGuard::isPosted(self::REQUEST)) {
            return;
        }

        $rawReturn = $_POST['mino_magic_return'] ?? '';
        $return = MagicLinkReturn::tryFrom(is_string($rawReturn) ? sanitize_key(wp_unslash($rawReturn)) : '') ?? MagicLinkReturn::Dashboard;
        if (is_user_logged_in()) {
            AccountFormGuard::sendElsewhere($return->url());
        }
        if (!AccountFormGuard::isFresh(self::REQUEST)) {
            return;
        }

        $email = sanitize_email((string) wp_unslash($_POST['username'] ?? ''));
        if (is_email($email) === false) {
            wc_add_notice(__('Vul een geldig e-mailadres in.', 'minomarkt'), 'error', ['id' => AccountLoginContext::USERNAME]);
            $this->refuse();

            return;
        }
        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::MagicLinkIp, ClientAddress::forRateLimiting()) || !$this->withinRateLimit($email)) {
            $this->refuse(RateLimitScope::MagicLinkIp->message());

            return;
        }

        $this->deferDelivery($email, $return);
        if ($return === MagicLinkReturn::Checkout) {
            wc_add_notice(
                __('Je ontvangt binnen een minuut een e-mail met een link. Open de link in deze browser, dan blijft je winkelmandje bewaard.', 'minomarkt'),
                'success',
                SessionNotices::staying(),
            );
            AccountFormGuard::sendElsewhere(wc_get_checkout_url());
        }

        $url = add_query_arg(self::SENT_PARAM, '1', $return->accountUrl());
        if (FormReply::isAwaited()) {
            FormReply::sent($this->piece(true), $url)->send();
        }
        wp_safe_redirect($url, 303);
        exit;
    }

    private function refuse(string $message = ''): void
    {
        if (FormReply::isAwaited()) {
            FormReply::rejected($this->piece(false), $message !== '' ? Toast::error($message) : null)->send();
        }
        if ($message !== '') {
            wc_add_notice($message, 'error');
        }
    }

    private function piece(bool $isSent): string
    {
        return (string) Timber::compile('blocks/account-dashboard.twig', [...AccountLoginContext::build(), 'linkSent' => $isSent, 'piece' => 'auth']);
    }

    /**
     * @return array{actionUrl: string, nonceField: string, returnTo: string}
     */
    public static function requestFormContext(MagicLinkReturn $return): array
    {
        return [
            'actionUrl' => $return->accountUrl(),
            'nonceField' => wp_nonce_field(self::REQUEST, AccountFormGuard::NONCE, true, false),
            'returnTo' => $return->value,
        ];
    }

    public function renderNotice(): void
    {
        $error = isset($_GET[AuthError::PARAMETER]) ? sanitize_key((string) $_GET[AuthError::PARAMETER]) : '';
        $authError = AuthError::tryFrom($error);
        if ($authError !== null) {
            wc_add_notice($this->errorMessage($authError), $authError === AuthError::SignedOut ? 'notice' : 'error');
        }
    }

    public function issueForUser(int $userId, string $purpose = MagicLinkPurpose::Login->value, MagicLinkReturn $return = MagicLinkReturn::Dashboard): void
    {
        $user = get_user_by('id', $userId);
        if (!$user instanceof \WP_User) {
            return;
        }

        $token = $this->createToken(['user_id' => $userId], $return);
        if ($token === null) {
            return;
        }

        $this->sendEmail($user->user_email, $token, MagicLinkPurpose::tryFrom($purpose) ?? MagicLinkPurpose::Login);
    }

    public function issueForEmail(string $email, MagicLinkReturn $return = MagicLinkReturn::Dashboard): void
    {
        $email = sanitize_email($email);
        if ($email === '' || !is_email($email)) {
            return;
        }

        if ($this->withinRateLimit($email)) {
            $this->deliver($email, $return);
        }
    }

    private function deliver(string $email, MagicLinkReturn $return): void
    {
        $user = get_user_by('email', $email);
        if ($user instanceof \WP_User) {
            $this->issueForUser((int) $user->ID, return: $return);

            return;
        }

        $this->offerAccount($email, $return);
    }

    private function offerAccount(string $email, MagicLinkReturn $return): void
    {
        if (
            get_option('woocommerce_enable_myaccount_registration') !== 'yes'
            || FixedWindowLimiter::tooManyRequests(RateLimitScope::RegisterIp, ClientAddress::forRateLimiting())
        ) {
            return;
        }

        $token = $this->createToken(['email' => $email], $return);
        if ($token !== null) {
            $this->sendEmail($email, $token, MagicLinkPurpose::NewAccount);
        }
    }

    private function deferDelivery(string $email, MagicLinkReturn $return): void
    {
        add_action('shutdown', function () use ($email, $return): void {
            self::finishResponse();
            $this->deliver($email, $return);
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
        $store->delete($suffix);
        $userId = is_array($payload) ? $this->accountFor($payload) : null;
        if ($userId === null) {
            $this->redirectWithError(AuthError::Invalid);
            return;
        }

        $rawReturn = $payload['return'] ?? '';
        $return = MagicLinkReturn::tryFrom(is_string($rawReturn) ? $rawReturn : '') ?? MagicLinkReturn::Dashboard;

        if (is_user_logged_in()) {
            wp_logout();
        }
        if ($return !== MagicLinkReturn::Checkout && function_exists('WC') && WC()->session instanceof \WC_Session_Handler) {
            WC()->session->destroy_session();
        }

        wp_set_current_user($userId);
        wp_set_auth_cookie($userId, false);

        $redirect = $return === MagicLinkReturn::Dashboard
            ? add_query_arg('mino_auth_ok', '1', $return->url())
            : $return->url();

        wp_safe_redirect($redirect);
        exit;
    }

    /**
     * @param array<mixed> $payload
     */
    private function accountFor(array $payload): ?int
    {
        $userId = (int) ($payload['user_id'] ?? 0);
        if ($userId > 0) {
            return $userId;
        }

        $email = $payload['email'] ?? '';
        if (!is_string($email) || !is_email($email)) {
            return null;
        }

        $existing = get_user_by('email', $email);
        if ($existing instanceof \WP_User) {
            return (int) $existing->ID;
        }

        $created = $this->registration->create(new VerifiedCustomerIdentity($email, '', ''));
        if ($created instanceof \WP_Error) {
            return null;
        }
        GeneratedPassword::record($created);

        return $created;
    }

    /**
     * @param array{user_id: int}|array{email: string} $owner
     */
    private function createToken(array $owner, MagicLinkReturn $return): ?string
    {
        $token = bin2hex(random_bytes(32));

        $stored = Cache::for(CacheGroup::MagicToken, self::TOKEN_TTL_MINUTES * MINUTE_IN_SECONDS)->set(
            hash('sha256', $token),
            [...$owner, 'return' => $return->value],
        );

        return $stored ? $token : null;
    }

    private function sendEmail(string $address, string $token, MagicLinkPurpose $purpose): void
    {
        $url = add_query_arg(self::QUERY_PARAM, $token, home_url('/'));

        $body = (string) Timber::compile('emails/magic-link.twig', array_merge(EmailBrand::context(), [
            'heading' => $purpose->subject(),
            'intro' => $purpose->introduction(),
            'button_label' => $purpose->buttonLabel(),
            'privacy_url' => $purpose->asksConsent() ? get_privacy_policy_url() : '',
            'url' => esc_url($url),
            'expiry_notice' => sprintf(
                /* translators: %d: token TTL in minutes */
                __('Deze link verloopt over %d minuten en werkt eenmalig.', 'minomarkt'),
                self::TOKEN_TTL_MINUTES,
            ),
        ]));

        wp_mail(
            $address,
            $purpose->subject(),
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

        $url = add_query_arg(AuthError::PARAMETER, $code->value, wc_get_page_permalink('myaccount'));
        wp_safe_redirect($url);
        exit;
    }

    private function errorMessage(AuthError $code): string
    {
        return match ($code) {
            AuthError::Expired => __('Deze inloglink is verlopen. Vraag een nieuwe aan.', 'minomarkt'),
            AuthError::Invalid => __('Deze inloglink is ongeldig of al gebruikt.', 'minomarkt'),
            AuthError::SignedOut => __('Je was intussen uitgelogd. Log in, dan ga je verder waar je was.', 'minomarkt'),
        };
    }
}
