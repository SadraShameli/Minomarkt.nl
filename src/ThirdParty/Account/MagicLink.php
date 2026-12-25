<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\Config\ShopSwitch;
use App\Core\Feedback\FormReply;
use App\Core\Feedback\SessionNotices;
use App\Core\Http\ClientAddress;
use App\Core\Http\PostRequest;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Customer\ConfirmedEmail;
use App\Customer\EmailAddress;
use App\Customer\GeneratedPassword;
use App\Customer\Identity\VerifiedCustomerIdentity;
use App\Customer\StaffAccount;
use App\Helpers\AccountLoginContext;
use App\Helpers\Toast;
use App\ThirdParty\Account\View\LinkConfirmation;
use App\ThirdParty\Nextend\Provider;
use Timber\Timber;

final class MagicLink implements Bootable
{
    public const string SENT_PARAM = 'mino_magic_sent';

    public const string REQUEST = 'mino_magic_link_request';

    private const string CONFIRM = 'mino_login_confirm';

    public function __construct(private readonly FederatedCustomerRegistration $registration)
    {
    }

    public function boot(): void
    {
        add_action('mino_magic_link_issue', [$this, 'issueForUser'], 10, 2);
        add_action('mino_magic_link_request', [$this, 'issueForEmail'], 10, 1);
        add_action('init', [$this, 'openLink'], 1);
        add_action('init', [$this, 'confirmLogin'], 1);
        add_action('template_redirect', [$this, 'guardConfirmation'], 5);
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
            $message = PostRequest::text(AccountLoginContext::USERNAME) === ''
                ? sprintf(__('%s is een verplicht veld.', 'minomarkt'), __('E-mailadres', 'minomarkt'))
                : __('Vul een geldig e-mailadres in.', 'minomarkt');
            wc_add_notice($message, 'error', ['id' => AccountLoginContext::USERNAME]);
            $this->refuse();

            return;
        }
        if (EmailAddress::isTooLong($email)) {
            wc_add_notice(EmailAddress::tooLongMessage(), 'error', ['id' => AccountLoginContext::USERNAME]);
            $this->refuse();

            return;
        }
        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::MagicLinkIp, ClientAddress::forRateLimiting()) || !$this->withinRateLimit($email)) {
            $this->refuse(RateLimitScope::MagicLinkIp->message());

            return;
        }
        if (AccountMailBudget::isSpent() || FixedWindowLimiter::tooManyRequests(RateLimitScope::MagicLinkIpDay, ClientAddress::forRateLimiting())) {
            $this->refuse(self::spentMessage(), true);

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

    private function refuse(string $message = '', bool $needsPassword = false): void
    {
        if (FormReply::isAwaited()) {
            FormReply::rejected($this->piece(false, $needsPassword), $message !== '' ? Toast::error($message) : null)->send();
        }
        if ($message !== '') {
            wc_add_notice($message, 'error');
        }
    }

    private function piece(bool $isSent, bool $needsPassword = false): string
    {
        $context = AccountLoginContext::build();

        return (string) Timber::compile('blocks/account-dashboard.twig', [
            ...$context,
            'linkSent' => $isSent,
            'loginExpanded' => $needsPassword || $context['loginExpanded'],
            'piece' => 'auth',
        ]);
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

        if (StaffAccount::is($user)) {
            $this->explainToStaff($user);

            return;
        }

        $token = AccountLink::Login->create(['user_id' => $userId, 'email' => $user->user_email, 'return' => $return->value]);
        if ($token === null) {
            return;
        }

        $this->sendEmail($user->user_email, $token, MagicLinkPurpose::tryFrom($purpose) ?? MagicLinkPurpose::Login);
    }

    public function issueForEmail(string $email, MagicLinkReturn $return = MagicLinkReturn::Dashboard): void
    {
        $email = sanitize_email($email);
        if ($email === '' || !is_email($email) || EmailAddress::isTooLong($email)) {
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
            !ShopSwitch::isOn('woocommerce_enable_myaccount_registration')
            || FixedWindowLimiter::tooManyRequests(RateLimitScope::RegisterIp, ClientAddress::forRateLimiting())
        ) {
            return;
        }

        $token = AccountLink::Login->create(['email' => $email, 'return' => $return->value]);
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

    public function openLink(): void
    {
        if (!AccountLink::Login->isOpened()) {
            return;
        }

        nocache_headers();
        header('Referrer-Policy: no-referrer');
        if (!AccountLink::Login->keepOpened()) {
            $this->explainDeadLink();
        }

        wp_safe_redirect(AccountLink::Login->pageUrl());
        exit;
    }

    public function guardConfirmation(): void
    {
        if (!AccountLink::Login->isPageRequested() || !is_account_page()) {
            return;
        }

        nocache_headers();
        if (self::confirmation() !== null) {
            return;
        }
        if (is_user_logged_in()) {
            wp_safe_redirect(MagicLinkReturn::Dashboard->url());
            exit;
        }
        $this->explainDeadLink();
    }

    public static function confirmation(): ?LinkConfirmation
    {
        $payload = AccountLink::Login->isPageRequested() ? AccountLink::Login->payload() : null;
        $email = $payload['email'] ?? '';
        if (!is_string($email) || $email === '') {
            return null;
        }

        $purpose = email_exists($email) === false ? MagicLinkPurpose::NewAccount : MagicLinkPurpose::Login;

        return new LinkConfirmation(
            title: $purpose->buttonLabel(),
            text: $purpose->confirmation(),
            address: $email,
            button: $purpose->buttonLabel(),
            action: self::CONFIRM,
        );
    }

    public function confirmLogin(): void
    {
        if (($_POST['action'] ?? null) !== self::CONFIRM) {
            return;
        }

        nocache_headers();
        $nonce = $_POST[AccountFormGuard::NONCE] ?? '';
        if (!is_string($nonce) || wp_verify_nonce($nonce, self::CONFIRM) === false) {
            wp_safe_redirect(AccountLink::Login->pageUrl(), 303);
            exit;
        }

        $payload = AccountLink::Login->payload();
        if ($payload === null) {
            $this->explainDeadLink();
        }
        AccountLink::Login->take();
        $userId = $this->accountFor($payload);
        if ($userId === null) {
            $this->redirectWithError(AuthError::Invalid);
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
        $email = $payload['email'] ?? '';
        if (!is_string($email) || !is_email($email)) {
            return null;
        }

        $user = get_user_by('email', $email);
        $userId = (int) ($payload['user_id'] ?? 0);
        if ($user instanceof \WP_User) {
            if (($userId > 0 && $userId !== $user->ID) || StaffAccount::is($user)) {
                return null;
            }
            ConfirmedEmail::record($user->ID, $email);

            return $user->ID;
        }
        if ($userId > 0) {
            return null;
        }

        $created = $this->registration->create(new VerifiedCustomerIdentity($email, '', ''));
        if ($created instanceof \WP_Error) {
            return null;
        }
        GeneratedPassword::record($created);

        return $created;
    }

    private function sendEmail(string $address, string $token, MagicLinkPurpose $purpose): void
    {
        (new AccountLinkMail(
            subject: $purpose->subject(),
            introduction: $purpose->introduction(),
            button: $purpose->buttonLabel(),
            url: AccountLink::Login->url($token),
            footnote: AccountLinkMail::expiry(AccountLink::Login),
            privacyUrl: $purpose->asksConsent() ? get_privacy_policy_url() : '',
        ))->send($address);
    }

    private function explainToStaff(\WP_User $user): void
    {
        (new AccountLinkMail(
            subject: __('Inloggen op je account', 'minomarkt'),
            introduction: self::hasGoogle()
                ? __('Je vroeg een inloglink aan. Voor een medewerkersaccount werkt die link niet. Log in met je wachtwoord of met Google.', 'minomarkt')
                : __('Je vroeg een inloglink aan. Voor een medewerkersaccount werkt die link niet. Log in met je wachtwoord.', 'minomarkt'),
            button: __('Naar inloggen', 'minomarkt'),
            url: AccountLoginContext::passwordUrl(MagicLinkReturn::Dashboard),
        ))->send($user->user_email);
    }

    private static function spentMessage(): string
    {
        return self::hasGoogle()
            ? __('We kunnen je vandaag geen inloglink mailen. Log in met je wachtwoord of met Google, of probeer het morgen opnieuw.', 'minomarkt')
            : __('We kunnen je vandaag geen inloglink mailen. Log in met je wachtwoord, of probeer het morgen opnieuw.', 'minomarkt');
    }

    private static function hasGoogle(): bool
    {
        return Provider::Google->instance()?->isEnabled() === true;
    }

    private function withinRateLimit(string $email): bool
    {
        return !FixedWindowLimiter::tooManyRequests(RateLimitScope::MagicLinkEmail, strtolower($email));
    }

    private function explainDeadLink(): never
    {
        if (!AccountLink::Login->wasUsed()) {
            $this->redirectWithError(AuthError::Invalid);
        }
        if (is_user_logged_in()) {
            wp_safe_redirect(MagicLinkReturn::Dashboard->url());
            exit;
        }
        $this->redirectWithError(AuthError::Used);
    }

    private function redirectWithError(AuthError $code): never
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
            AuthError::Used => __('Deze inloglink is al gebruikt. Vraag een nieuwe aan.', 'minomarkt'),
            AuthError::Invalid => __('Deze inloglink is ongeldig of al gebruikt. Vraag een nieuwe aan.', 'minomarkt'),
            AuthError::SignedOut => __('Je was intussen uitgelogd. Log in, dan ga je verder waar je was.', 'minomarkt'),
        };
    }
}
