<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Customer\Customer;
use App\Helpers\AccountPasswordContext;
use App\ThirdParty\Account\AccountHook;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\View\SectionHeading;

final class AccountEditSection extends AbstractAccountSection
{
    public const SLUG = 'bewerken';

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
        return 'user';
    }

    public function priority(): int
    {
        return 50;
    }

    public function wcEndpoint(): string
    {
        return 'edit-account';
    }

    public function heading(): SectionHeading
    {
        return new SectionHeading(
            $this->label(),
            __('Werk je naam, e-mailadres en wachtwoord bij.', 'minomarkt'),
        );
    }

    public function render(string $subpath): string
    {
        $userId = get_current_user_id();
        $current = wp_get_current_user();

        return $this->view('woocommerce/myaccount/edit-account.twig', [
            'user' => [
                'firstName' => (string) $current->first_name,
                'lastName' => (string) $current->last_name,
                'displayName' => (string) $current->display_name,
                'email' => (string) $current->user_email,
            ],
            'address' => $this->resolveAddress($userId),
            'formAction' => '',
            'password' => AccountPasswordContext::build($userId),
            'nonceField' => (string) wp_nonce_field('save_account_details', 'save-account-details-nonce', true, false),
            'beforeEditAccountForm' => AccountHook::BeforeEditAccount->render(),
            'afterEditAccountForm' => AccountHook::AfterEditAccount->render(),
        ]);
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
