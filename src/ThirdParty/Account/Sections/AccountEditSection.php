<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Core\Feedback\FormReply;
use App\Customer\Customer;
use App\Customer\GeneratedPassword;
use App\Helpers\PanelTone;
use App\Helpers\Toast;
use App\Helpers\ToastType;
use App\Helpers\WcNotices;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\AccountFormGuard;
use App\ThirdParty\Account\AccountHook;
use App\ThirdParty\Account\EmailChange;
use App\ThirdParty\Account\MagicLinkReturn;
use App\ThirdParty\Account\PasswordLink;
use App\ThirdParty\Account\View\AccountDetailsError;
use App\ThirdParty\Account\View\AccountPage;
use App\ThirdParty\Account\View\NavigationLabel;
use App\ThirdParty\Account\View\SectionDrawing;
use App\ThirdParty\Account\View\SectionHeading;

final class AccountEditSection extends AbstractAccountSection
{
    public const SLUG = 'bewerken';

    private const string ACTION_SAVE = 'save_account_details';

    private const string NONCE = 'save-account-details-nonce';

    private const string PASSWORD_PART = 'mino_password_form';

    private const string PLACE = 'details';

    private const int BEFORE_WOOCOMMERCE = 9;

    private const int AFTER_WOOCOMMERCE = 11;

    private bool $isRequested = false;

    public function slug(): string
    {
        return self::SLUG;
    }

    public function label(): string
    {
        return __('Accountdetails', 'minomarkt');
    }

    public function icon(): string
    {
        return 'line/user';
    }

    public function priority(): int
    {
        return 60;
    }

    public function wcEndpoint(): string
    {
        return 'edit-account';
    }

    public function heading(): SectionHeading
    {
        return self::groupHeading();
    }

    public static function groupHeading(): SectionHeading
    {
        return new SectionHeading(__('Mijn gegevens', 'minomarkt'));
    }

    public function navigationLabel(): NavigationLabel
    {
        return new NavigationLabel(__('Gegevens', 'minomarkt'));
    }

    public function tone(): PanelTone
    {
        return PanelTone::Sand;
    }

    public function drawing(): SectionDrawing
    {
        return SectionDrawing::Card;
    }

    public function bootstrap(): void
    {
        add_action('template_redirect', [$this, 'prepare'], self::BEFORE_WOOCOMMERCE);
        add_action('woocommerce_save_account_details', [$this, 'finish'], PHP_INT_MAX);
        add_action('template_redirect', [$this, 'explain'], self::AFTER_WOOCOMMERCE);
    }

    public function prepare(): void
    {
        $this->isRequested = AccountFormGuard::isPosted(self::ACTION_SAVE);
        if (!$this->isRequested || !AccountFormGuard::admits(self::ACTION_SAVE, MagicLinkReturn::Details, self::NONCE)) {
            return;
        }

        if (!$this->isPasswordForm()) {
            unset($_POST['password_current'], $_POST['password_1'], $_POST['password_2']);
            $this->keepOwnAddress();

            return;
        }

        if (empty($_POST['password_1'])) {
            wc_add_notice(sprintf(__('%s is een verplicht veld.', 'minomarkt'), __('Nieuw wachtwoord', 'minomarkt')), 'error', ['id' => 'password_1']);
            unset($_POST['action']);

            return;
        }

        $user = wp_get_current_user();
        add_filter('woocommerce_save_account_details_required_fields', '__return_empty_array');
        $_POST['account_first_name'] = wp_slash($this->plain((string) $user->first_name));
        $_POST['account_last_name'] = wp_slash($this->plain((string) $user->last_name));
        $_POST['account_display_name'] = wp_slash($this->plain((string) $user->display_name));
        $_POST['account_email'] = wp_slash((string) $user->user_email);
    }

    private function keepOwnAddress(): void
    {
        $email = $_POST['account_email'] ?? '';
        $stored = (string) wp_get_current_user()->user_email;
        if (is_string($email) && strcasecmp(trim((string) wp_unslash($email)), $stored) === 0) {
            $_POST['account_email'] = wp_slash($stored);
        }
    }

    public function finish(): void
    {
        if (!$this->isRequested || wc_notice_count('error') > 0) {
            return;
        }

        $_POST = [];
        $this->settle(
            self::PLACE,
            MagicLinkReturn::Details->url(),
            self::savedToast(),
        );
    }

    private static function savedToast(): Toast
    {
        $email = EmailChange::requested();

        return $email === ''
            ? Toast::success(html_entity_decode(__('Account details changed successfully.', 'woocommerce'), ENT_QUOTES | ENT_HTML5, 'UTF-8'))
            : new Toast(ToastType::Info, sprintf(__('Je gegevens zijn opgeslagen. Klik op de link in de mail aan %s om je nieuwe e-mailadres te bevestigen. Tot die tijd blijft je oude adres gelden.', 'minomarkt'), $email), stays: true);
    }

    public function explain(): void
    {
        if (!$this->isRequested || !FormReply::isAwaited()) {
            return;
        }

        $piece = $this->render('')->piece(self::PLACE);
        $message = WcNotices::firstError('');
        wc_clear_notices();
        FormReply::rejected($piece, $message !== '' ? Toast::error($message) : null)->send();
    }

    public function render(string $subpath): AccountPage
    {
        $userId = get_current_user_id();
        $current = wp_get_current_user();

        return $this->view('woocommerce/myaccount/edit-account.twig', [
            'user' => [
                'firstName' => $this->entered('account_first_name', $this->plain((string) $current->first_name)),
                'lastName' => $this->entered('account_last_name', $this->plain((string) $current->last_name)),
                'displayName' => $this->entered('account_display_name', $this->plain((string) $current->display_name)),
                'email' => $this->entered('account_email', (string) $current->user_email),
            ],
            'address' => $this->enteredAddress($this->resolveAddress($userId)),
            'errors' => AccountDetailsError::take(),
            'emailPassword' => EmailChange::PASSWORD,
            'password' => ['initial' => GeneratedPassword::isPending($userId)],
            'saveFields' => AccountFormGuard::fields(self::ACTION_SAVE, self::NONCE),
            'linkFields' => AccountFormGuard::fields(PasswordLink::ACTION),
            'passwordPart' => self::PASSWORD_PART,
            'owner' => AccountFormGuard::owner(),
            'beforeEditAccountForm' => AccountHook::BeforeEditAccount->render(),
            'afterEditAccountForm' => AccountHook::AfterEditAccount->render(),
        ]);
    }

    private function isPasswordForm(): bool
    {
        return !empty($_POST[self::PASSWORD_PART]);
    }

    private function entered(string $field, string $stored): string
    {
        $value = $_POST[$field] ?? null;

        return ($_POST['action'] ?? '') === self::ACTION_SAVE && !$this->isPasswordForm() && is_string($value)
            ? sanitize_text_field(wp_unslash($value))
            : $stored;
    }

    private function plain(string $stored): string
    {
        return wp_specialchars_decode($stored, ENT_QUOTES);
    }

    /**
     * @param array{phone: string, company: string, address_1: string, address_2: string, postcode: string, city: string} $stored
     * @return array{phone: string, company: string, address_1: string, address_2: string, postcode: string, city: string}
     */
    private function enteredAddress(array $stored): array
    {
        return [
            'phone' => $this->entered('mino_addr_phone', $stored['phone']),
            'company' => $this->entered('mino_addr_company', $stored['company']),
            'address_1' => $this->entered('mino_addr_address_1', $stored['address_1']),
            'address_2' => $this->entered('mino_addr_address_2', $stored['address_2']),
            'postcode' => $this->entered('mino_addr_postcode', $stored['postcode']),
            'city' => $this->entered('mino_addr_city', $stored['city']),
        ];
    }

    /**
     * @return array{phone: string, company: string, address_1: string, address_2: string, postcode: string, city: string}
     */
    private function resolveAddress(int $userId): array
    {
        $customer = Customer::for($userId);
        if ($customer === null) {
            return $this->emptyAddress();
        }

        $billing = $customer->billingAddress();
        if (!$billing->isEmpty()) {
            return [
                'phone' => $billing->phone,
                'company' => $billing->company,
                'address_1' => $billing->address1,
                'address_2' => $billing->address2,
                'postcode' => $billing->postcode,
                'city' => $billing->city,
            ];
        }

        $default = $customer->defaultAddress();
        if ($default === null) {
            return $this->emptyAddress();
        }

        return [
            'phone' => $default->phone,
            'company' => $default->company,
            'address_1' => $default->address1,
            'address_2' => $default->address2,
            'postcode' => $default->postcode,
            'city' => $default->city,
        ];
    }

    /**
     * @return array{phone: string, company: string, address_1: string, address_2: string, postcode: string, city: string}
     */
    private function emptyAddress(): array
    {
        return [
            'phone' => '',
            'company' => '',
            'address_1' => '',
            'address_2' => '',
            'postcode' => '',
            'city' => '',
        ];
    }
}
