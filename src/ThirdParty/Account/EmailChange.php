<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Customer\ConfirmedEmail;
use App\Customer\EmailAddress;
use App\Customer\GeneratedPassword;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;
use App\Helpers\Toast;
use App\Shop\ShopFacts;
use App\ThirdParty\Account\View\LinkConfirmation;

final class EmailChange implements Bootable
{
    public const string PASSWORD = 'mino_email_password';

    private const string CONFIRM = 'mino_email_confirm';

    private const string LATEST = 'mino_email_change';

    private static string $requested = '';

    public function boot(): void
    {
        add_action('woocommerce_save_account_details_errors', [$this, 'hold'], PHP_INT_MAX, 2);
        add_action('woocommerce_save_account_details', [$this, 'sendLink']);
        add_action('init', [$this, 'openLink'], 1);
        add_action('template_redirect', [$this, 'guardConfirmation'], 5);
        add_action('template_redirect', [$this, 'confirm'], 5);
    }

    public static function requested(): string
    {
        return self::$requested;
    }

    public function hold(\WP_Error $errors, \stdClass $changes): void
    {
        $user = wp_get_current_user();
        $current = $user->user_email;
        $email = is_string($changes->user_email ?? null) ? $changes->user_email : '';
        if ($email === '' || strcasecmp($email, $current) === 0) {
            return;
        }

        $changes->user_email = $current;
        if ($errors->has_errors() || wc_notice_count('error') > 0) {
            return;
        }
        if (EmailAddress::isTooLong($email)) {
            wc_add_notice(EmailAddress::tooLongMessage(), 'error', ['id' => 'account_email']);

            return;
        }
        if (!GeneratedPassword::isPending($user->ID) && !$this->provesPassword($user)) {
            return;
        }
        if (AccountMailBudget::isSpent()) {
            $errors->add('mino_email_change', RateLimitScope::AccountMailTotal->message());

            return;
        }
        if (
            FixedWindowLimiter::tooManyRequests(RateLimitScope::EmailChange, (string) get_current_user_id())
            || FixedWindowLimiter::tooManyRequests(RateLimitScope::MagicLinkEmail, strtolower($email))
        ) {
            $errors->add('mino_email_change', RateLimitScope::EmailChange->message());

            return;
        }

        self::$requested = $email;
    }

    public function sendLink(int $userId): void
    {
        $user = get_user_by('id', $userId);
        if (self::$requested === '' || !$user instanceof \WP_User) {
            return;
        }

        $request = wp_generate_uuid4();
        $isAnnounced = EmailUndo::announce($user, self::$requested);
        $token = !$isAnnounced ? null : AccountLink::Email->create([
            'user_id' => $userId,
            'email' => self::$requested,
            'request' => $request,
            'account' => self::fingerprint($user),
        ]);
        update_user_meta($userId, self::LATEST, $request);
        if ($token !== null && self::mail($token)->send(self::$requested)) {
            return;
        }

        self::$requested = '';
        wc_add_notice(__('We konden de bevestigingsmail niet versturen. Je e-mailadres is niet gewijzigd. Probeer het later opnieuw.', 'minomarkt'), 'error');
    }

    public function openLink(): void
    {
        if (AccountLink::Email->isOpened()) {
            AccountLink::Email->openPage();
        }
    }

    public static function cancel(int $userId): void
    {
        if ($userId > 0) {
            delete_user_meta($userId, self::LATEST);
        }
    }

    public static function store(int $userId, string $email): bool
    {
        add_filter('send_email_change_email', '__return_false', PHP_INT_MIN);
        try {
            $saved = wp_update_user(['ID' => $userId, 'user_email' => $email]);
        } finally {
            remove_filter('send_email_change_email', '__return_false', PHP_INT_MIN);
        }
        clean_user_cache($userId);
        $user = get_userdata($userId);
        if (is_wp_error($saved) || !$user instanceof \WP_User || strcasecmp($user->user_email, $email) !== 0) {
            error_log(sprintf('[Mino account] e-mail change of user %d was not saved: %s', $userId, is_wp_error($saved) ? $saved->get_error_code() : 'other value'));

            return false;
        }

        self::cancel($userId);
        ConfirmedEmail::record($userId, $email);
        $customer = new \WC_Customer($userId);
        $customer->set_billing_email($email);
        $customer->save();

        return true;
    }

    public function guardConfirmation(): void
    {
        if (!AccountLink::Email->isPageRequested() || !is_account_page()) {
            return;
        }

        nocache_headers();
        if (self::confirmation() === null) {
            $this->leave(self::deadLink());
        }
    }

    public static function confirmation(): ?LinkConfirmation
    {
        $payload = AccountLink::Email->isPageRequested() ? AccountLink::Email->payload() : null;
        $email = $payload['email'] ?? '';

        return is_string($email) && $email !== ''
            ? new LinkConfirmation(
                title: __('E-mailadres bevestigen', 'minomarkt'),
                text: __('Dit wordt het nieuwe e-mailadres van je account:', 'minomarkt'),
                address: $email,
                button: __('Bevestigen', 'minomarkt'),
                action: self::CONFIRM,
            )
            : null;
    }

    public function confirm(): void
    {
        if (!AccountFormGuard::isPosted(self::CONFIRM)) {
            return;
        }
        if (!AccountFormGuard::isFresh(self::CONFIRM)) {
            AccountFormGuard::sendElsewhere(AccountLink::Email->pageUrl());
        }

        $payload = AccountLink::Email->payload();
        if ($payload === null) {
            $this->leave(self::deadLink());
        }
        AccountLink::Email->take();
        $this->leave($this->change($payload));
    }

    /**
     * @param array<mixed> $payload
     */
    private function change(array $payload): Toast
    {
        $user = get_user_by('id', (int) ($payload['user_id'] ?? 0));
        $email = $payload['email'] ?? '';
        if (
            !$user instanceof \WP_User
            || !is_string($email)
            || is_email($email) === false
            || !hash_equals((string) get_user_meta($user->ID, self::LATEST, true), (string) ($payload['request'] ?? ''))
            || !hash_equals(self::fingerprint($user), (string) ($payload['account'] ?? ''))
        ) {
            return Toast::error(self::invalidMessage());
        }

        return DatabaseLock::run(
            DatabaseLockScope::CustomerEmail,
            strtolower($email),
            static fn (): Toast => self::save($user->ID, $email),
            static fn (): Toast => Toast::error(self::failedMessage()),
        );
    }

    private static function save(int $userId, string $email): Toast
    {
        if (email_exists($email) !== false) {
            return Toast::error(__('Dit e-mailadres hoort al bij een ander account. Je e-mailadres is niet gewijzigd.', 'minomarkt'));
        }

        return self::store($userId, $email)
            ? Toast::success(__('Je e-mailadres is gewijzigd.', 'minomarkt'))
            : Toast::error(self::failedMessage());
    }

    public static function mail(string $token): AccountLinkMail
    {
        return new AccountLinkMail(
            subject: __('Bevestig je nieuwe e-mailadres', 'minomarkt'),
            introduction: sprintf(__('Klik op de knop hieronder om dit e-mailadres te gebruiken voor je account bij %s. Tot die tijd blijft je oude adres gelden.', 'minomarkt'), ShopFacts::name()),
            button: __('E-mailadres bevestigen', 'minomarkt'),
            url: AccountLink::Email->url($token),
            footnote: AccountLinkMail::expiry(AccountLink::Email) . ' ' . __('Heb je dit niet aangevraagd? Dan hoef je niets te doen.', 'minomarkt'),
        );
    }

    private function leave(Toast $toast): never
    {
        AccountFlashNotice::say($toast);
        AccountFormGuard::sendElsewhere(is_user_logged_in() ? MagicLinkReturn::Details->url() : (string) wc_get_page_permalink('myaccount'));
    }

    private function provesPassword(\WP_User $user): bool
    {
        $subject = self::PASSWORD . '|' . $user->ID;
        $password = $_POST[self::PASSWORD] ?? '';
        $error = match (true) {
            FixedWindowLimiter::isLimited(RateLimitScope::LoginUser, $subject) => RateLimitScope::LoginUser->message(),
            !is_string($password) || $password === '' => __('Vul je huidige wachtwoord in om je e-mailadres te wijzigen.', 'minomarkt'),
            !wp_check_password($password, $user->user_pass, $user->ID) => __('Dit wachtwoord klopt niet. Probeer het opnieuw.', 'minomarkt'),
            default => '',
        };
        if ($error === '') {
            return true;
        }

        FixedWindowLimiter::hit(RateLimitScope::LoginUser, $subject);
        wc_add_notice($error, 'error', ['id' => self::PASSWORD]);

        return false;
    }

    private static function deadLink(): Toast
    {
        return AccountLink::Email->wasUsed() ? Toast::info(AccountLink::usedMessage()) : Toast::error(self::invalidMessage());
    }

    private static function fingerprint(\WP_User $user): string
    {
        return wp_hash($user->user_email . '|' . $user->user_pass);
    }

    private static function invalidMessage(): string
    {
        return __('Deze bevestigingslink is ongeldig of al gebruikt. Vul je nieuwe e-mailadres opnieuw in bij je gegevens.', 'minomarkt');
    }

    private static function failedMessage(): string
    {
        return __('Je e-mailadres kon niet worden gewijzigd. Probeer het later opnieuw.', 'minomarkt');
    }
}
