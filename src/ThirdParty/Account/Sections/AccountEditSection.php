<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Customer\Customer;
use App\Helpers\AccountPasswordContext;
use App\Helpers\PanelTone;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\AccountHook;
use App\ThirdParty\Account\View\AccountDetailsError;
use App\ThirdParty\Account\View\AccountPage;
use App\ThirdParty\Account\View\NavigationLabel;
use App\ThirdParty\Account\View\SectionDrawing;
use App\ThirdParty\Account\View\SectionHeading;

final class AccountEditSection extends AbstractAccountSection
{
    public const SLUG = 'bewerken';

    private const string ACTION_SAVE = 'save_account_details';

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
            'errors' => AccountDetailsError::byField(),
            'formAction' => '',
            'password' => AccountPasswordContext::build($userId),
            'nonceField' => (string) wp_nonce_field(self::ACTION_SAVE, 'save-account-details-nonce', true, false),
            'beforeEditAccountForm' => AccountHook::BeforeEditAccount->render(),
            'afterEditAccountForm' => AccountHook::AfterEditAccount->render(),
        ]);
    }

    private function entered(string $field, string $stored): string
    {
        $value = $_POST[$field] ?? null;

        return ($_POST['action'] ?? '') === self::ACTION_SAVE && is_string($value)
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
