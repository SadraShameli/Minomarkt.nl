<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Customer\ConfirmedEmail;
use App\Customer\GeneratedPassword;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;
use App\Helpers\Toast;
use App\ThirdParty\Account\View\LinkConfirmation;
use App\ThirdParty\Nextend\Provider;
use App\ThirdParty\Notifications\Emails\AdminAlertMail;

final class EmailUndo implements Bootable
{
    private const string CONFIRM = 'mino_email_undo_confirm';

    private const string OLD = 'old';

    private const string NEW = 'new';

    public function __construct(private readonly CustomerLinkStore $links = new CustomerLinkStore())
    {
    }

    public function boot(): void
    {
        add_action('init', [$this, 'openLink'], 1);
        add_action('template_redirect', [$this, 'guardConfirmation'], 5);
        add_action('template_redirect', [$this, 'confirm'], 5);
    }

    public static function announce(\WP_User $user, string $email): bool
    {
        $token = AccountLink::Undo->create([CustomerLinkStore::CUSTOMER => $user->ID, self::OLD => $user->user_email, self::NEW => $email]);

        return $token !== null && self::mail($token, $email)->send($user->user_email);
    }

    public static function mail(string $token, string $email): AccountLinkMail
    {
        return new AccountLinkMail(
            subject: __('Je e-mailadres wordt gewijzigd', 'minomarkt'),
            introduction: sprintf(__('Er is gevraagd om het e-mailadres van je Mino Markt account te wijzigen in %s. Was jij dit? Dan hoef je niets te doen.', 'minomarkt'), $email),
            button: __('Dit was ik niet', 'minomarkt'),
            url: AccountLink::Undo->url($token),
            footnote: __('Met deze knop zet je je oude e-mailadres terug, ook als het al is gewijzigd. De knop werkt 7 dagen en eenmalig.', 'minomarkt'),
        );
    }

    public function openLink(): void
    {
        if (AccountLink::Undo->isOpened()) {
            AccountLink::Undo->openPage();
        }
    }

    public function guardConfirmation(): void
    {
        if (!AccountLink::Undo->isPageRequested() || !is_account_page()) {
            return;
        }

        nocache_headers();
        if (self::confirmation() === null) {
            $this->leave(self::deadLink());
        }
    }

    public static function confirmation(): ?LinkConfirmation
    {
        $payload = AccountLink::Undo->isPageRequested() ? AccountLink::Undo->payload() : null;
        $email = $payload[self::NEW] ?? '';

        return is_string($email) && $email !== ''
            ? new LinkConfirmation(
                title: __('Was jij dit niet?', 'minomarkt'),
                text: __('Er is gevraagd om het e-mailadres van je account te wijzigen in', 'minomarkt'),
                address: $email,
                button: __('Dit was ik niet', 'minomarkt'),
                action: self::CONFIRM,
                explanation: __('We zetten je oude e-mailadres terug en loggen alle apparaten uit. Daarna kies je een nieuw wachtwoord.', 'minomarkt'),
            )
            : null;
    }

    public function confirm(): void
    {
        if (!AccountFormGuard::isPosted(self::CONFIRM)) {
            return;
        }
        if (!AccountFormGuard::isFresh(self::CONFIRM)) {
            AccountFormGuard::sendElsewhere(AccountLink::Undo->pageUrl());
        }

        $payload = AccountLink::Undo->payload();
        $user = get_user_by('id', (int) ($payload[CustomerLinkStore::CUSTOMER] ?? 0));
        $old = $payload[self::OLD] ?? '';
        if ($payload === null || !$user instanceof \WP_User || !is_string($old) || is_email($old) === false) {
            $this->leave(self::deadLink());
        }

        AccountFormGuard::sendElsewhere(DatabaseLock::run(
            DatabaseLockScope::CustomerEmail,
            strtolower($old),
            fn (): string => $this->restore($user, $old, (int) ($payload[CustomerLinkStore::CREATED] ?? 0)),
            static fn (): string => AccountLink::Undo->pageUrl(),
        ));
    }

    private function restore(\WP_User $user, string $old, int $created): string
    {
        AccountLink::Undo->take();
        $this->links->forgetSince($user->ID, $created);
        EmailChange::cancel($user->ID);
        $this->lockOut($user);

        $isChanged = strcasecmp($user->user_email, $old) !== 0;
        if ($isChanged && !$this->putBack($user, $old)) {
            $this->askStaff($user, $old);
            AccountFlashNotice::say(Toast::error(__('Alle apparaten zijn uitgelogd, maar we konden je oude e-mailadres niet terugzetten. Neem contact met ons op.', 'minomarkt')));

            return (string) wc_get_page_permalink('myaccount');
        }

        AccountFlashNotice::say(Toast::success($isChanged
            ? __('Je oude e-mailadres staat weer op je account en alle apparaten zijn uitgelogd. Kies nu een nieuw wachtwoord.', 'minomarkt')
            : __('De wijziging is geannuleerd en alle apparaten zijn uitgelogd. Kies nu een nieuw wachtwoord.', 'minomarkt')));
        $key = AccountMailBudget::withoutMail(static fn (): string|\WP_Error => get_password_reset_key($user));

        return is_string($key) ? add_query_arg(['key' => $key, 'id' => $user->ID], wc_lostpassword_url()) : wc_lostpassword_url();
    }

    private function lockOut(\WP_User $user): void
    {
        if (is_user_logged_in()) {
            wp_logout();
        }
        wp_set_password(wp_generate_password(32, true, true), $user->ID);
        GeneratedPassword::record($user->ID);
        \WP_Session_Tokens::get_instance($user->ID)->destroy_all();
        $google = Provider::Google->instance();
        if ($google !== null && $google->isUserConnected($user->ID)) {
            $google->removeConnectionByUserID($user->ID);
        }
    }

    private function putBack(\WP_User $user, string $old): bool
    {
        if (email_exists($old) !== false) {
            return false;
        }

        add_filter('send_email_change_email', '__return_false', PHP_INT_MAX);
        $saved = wp_update_user(['ID' => $user->ID, 'user_email' => $old]);
        remove_filter('send_email_change_email', '__return_false', PHP_INT_MAX);
        if (is_wp_error($saved)) {
            return false;
        }

        EmailChange::settle($user->ID, $old);

        return true;
    }

    private function askStaff(\WP_User $user, string $old): void
    {
        error_log(sprintf('[Mino account] old e-mail address of user %d could not be put back', $user->ID));
        AdminAlertMail::send(
            __('E-mailadres van een klant handmatig terugzetten', 'minomarkt'),
            __('E-mailadres handmatig terugzetten', 'minomarkt'),
            [
                __('Een klant meldt dat iemand anders het e-mailadres van het account heeft gewijzigd. Het oude adres kon niet automatisch worden teruggezet, waarschijnlijk omdat er een tweede account op staat.', 'minomarkt'),
                sprintf(__('Het oude e-mailadres is %s.', 'minomarkt'), $old),
            ],
            admin_url('user-edit.php?user_id=' . $user->ID),
            __('Gebruiker bekijken', 'minomarkt'),
        );
    }

    private function leave(Toast $toast): never
    {
        AccountFlashNotice::say($toast);
        AccountFormGuard::sendElsewhere((string) wc_get_page_permalink('myaccount'));
    }

    private static function deadLink(): Toast
    {
        return AccountLink::Undo->wasUsed() ? Toast::info(AccountLink::usedMessage()) : Toast::error(self::invalidMessage());
    }

    private static function invalidMessage(): string
    {
        return __('Deze link is verlopen of al gebruikt. Neem contact met ons op als er iets niet klopt met je account.', 'minomarkt');
    }
}
