<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Customer\Address;
use App\Customer\BillingAddress;
use App\Customer\Customer;
use App\Helpers\PanelTone;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\AccountFlashNotice;
use App\ThirdParty\Account\Request\AddressRequest;
use App\ThirdParty\Account\SectionPlacement;
use App\ThirdParty\Account\View\AccountPage;
use App\ThirdParty\Account\View\SectionDrawing;
use App\ThirdParty\Account\View\SectionHeading;

final class AddressSection extends AbstractAccountSection
{
    public const SLUG = 'adres';

    public const ACTION_SAVE = 'mino_address_save';

    public const ACTION_DELETE = 'mino_address_delete';

    public const ACTION_DEFAULT = 'mino_address_default';

    public function slug(): string
    {
        return self::SLUG;
    }

    public function label(): string
    {
        return __('Adressen', 'minomarkt');
    }

    public function icon(): string
    {
        return 'line/user';
    }

    public function priority(): int
    {
        return 70;
    }

    public function wcEndpoint(): string
    {
        return 'edit-address';
    }

    public function heading(): SectionHeading
    {
        return AccountEditSection::groupHeading();
    }

    public function bootstrap(): void
    {
        add_action('admin_post_' . self::ACTION_SAVE, [$this, 'handleSave']);
        add_action('admin_post_' . self::ACTION_DELETE, [$this, 'handleDelete']);
        add_action('admin_post_' . self::ACTION_DEFAULT, [$this, 'handleSetDefault']);
        add_action('woocommerce_save_account_details', [$this, 'saveFromAccountForm']);
        add_filter('woocommerce_checkout_get_value', [$this, 'prefillCheckout'], 10, 2);
        add_action('template_redirect', [$this, 'maybeFlushNotice']);
    }

    public function placement(): SectionPlacement
    {
        return SectionPlacement::Tab;
    }

    public function navParentSlug(): string
    {
        return AccountEditSection::SLUG;
    }

    public function tone(): PanelTone
    {
        return PanelTone::Sand;
    }

    public function drawing(): SectionDrawing
    {
        return SectionDrawing::House;
    }

    public function render(string $subpath): AccountPage
    {
        $addresses = self::getAddresses(get_current_user_id());
        $editingId = $this->requestedId('edit');

        return $this->view('woocommerce/myaccount/address-book.twig', [
            'addresses' => $addresses,
            'formAction' => admin_url('admin-post.php'),
            'saveAction' => self::ACTION_SAVE,
            'deleteAction' => self::ACTION_DELETE,
            'defaultAction' => self::ACTION_DEFAULT,
            'editing' => array_find($addresses, static fn (array $address): bool => $address['id'] === $editingId),
            'deletingId' => $this->requestedId('delete'),
            'isAdding' => isset($_GET['add']),
            'sectionUrl' => self::sectionUrl(),
        ]);
    }

    private function requestedId(string $parameter): string
    {
        $value = $_GET[$parameter] ?? '';

        return is_string($value) ? sanitize_text_field(wp_unslash($value)) : '';
    }

    public static function sectionUrl(): string
    {
        return trailingslashit((string) wc_get_page_permalink('myaccount')) . self::SLUG . '/';
    }

    public function maybeFlushNotice(): void
    {
        AccountFlashNotice::flushIntoWcNotices(get_current_user_id());
    }

    public function handleSave(): void
    {
        check_admin_referer(self::ACTION_SAVE);

        $customer = Customer::current();
        if ($customer === null) {
            wp_safe_redirect((string) wc_get_page_permalink('myaccount'));
            exit;
        }

        $request = AddressRequest::fromPost();

        $address = new Address(
            id: $request->id !== '' ? $request->id : wp_generate_uuid4(),
            label: $request->label,
            firstName: $request->firstName !== '' ? $request->firstName : $customer->firstName(),
            lastName: $request->lastName !== '' ? $request->lastName : $customer->lastName(),
            company: $request->company,
            postcode: $request->postcode,
            address1: $request->address1,
            address2: $request->address2,
            city: $request->city,
            phone: $request->phone,
            isDefault: $request->isDefault,
        );

        $customer->upsertAddress($address);

        AccountFlashNotice::success($customer->userId(), __('Adres opgeslagen.', 'minomarkt'));
        wp_safe_redirect(self::sectionUrl());
        exit;
    }

    public function handleDelete(): void
    {
        check_admin_referer(self::ACTION_DELETE);

        $customer = Customer::current();
        if ($customer === null) {
            wp_safe_redirect((string) wc_get_page_permalink('myaccount'));
            exit;
        }

        $id = sanitize_text_field((string) wp_unslash($_POST['address_id'] ?? ''));
        $customer->deleteAddress($id);

        AccountFlashNotice::info($customer->userId(), __('Adres verwijderd.', 'minomarkt'));
        wp_safe_redirect(self::sectionUrl());
        exit;
    }

    public function handleSetDefault(): void
    {
        check_admin_referer(self::ACTION_DEFAULT);

        $customer = Customer::current();
        if ($customer === null) {
            wp_safe_redirect((string) wc_get_page_permalink('myaccount'));
            exit;
        }

        $id = sanitize_text_field((string) wp_unslash($_POST['address_id'] ?? ''));
        $customer->setDefaultAddress($id);

        AccountFlashNotice::success($customer->userId(), __('Standaardadres bijgewerkt.', 'minomarkt'));
        wp_safe_redirect(self::sectionUrl());
        exit;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public static function getAddresses(int $userId): array
    {
        $customer = Customer::for($userId);
        if ($customer === null) {
            return [];
        }

        return array_map(static fn (Address $a): array => $a->toAcfRow(), $customer->addressBook());
    }

    /**
     * @return array<string, mixed>|null
     */
    public static function getDefault(int $userId): ?array
    {
        $customer = Customer::for($userId);
        if ($customer === null) {
            return null;
        }

        $default = $customer->defaultAddress();

        return $default?->toAcfRow();
    }

    public function saveFromAccountForm(int $userId): void
    {
        $customer = Customer::for($userId);
        if ($customer === null) {
            return;
        }

        $address1 = sanitize_text_field((string) wp_unslash($_POST['mino_addr_address_1'] ?? ''));
        $city = sanitize_text_field((string) wp_unslash($_POST['mino_addr_city'] ?? ''));
        $postcode = sanitize_text_field((string) wp_unslash($_POST['mino_addr_postcode'] ?? ''));

        if ($address1 === '' && $city === '' && $postcode === '') {
            return;
        }

        $firstName = sanitize_text_field((string) wp_unslash($_POST['account_first_name'] ?? ''));
        $lastName = sanitize_text_field((string) wp_unslash($_POST['account_last_name'] ?? ''));

        $billing = new BillingAddress(
            firstName: $firstName,
            lastName: $lastName,
            company: sanitize_text_field((string) wp_unslash($_POST['mino_addr_company'] ?? '')),
            address1: $address1,
            address2: sanitize_text_field((string) wp_unslash($_POST['mino_addr_address_2'] ?? '')),
            city: $city,
            postcode: $postcode,
            phone: sanitize_text_field((string) wp_unslash($_POST['mino_addr_phone'] ?? '')),
            country: 'NL',
        );

        $billing = $billing->withDefaults($customer->firstName(), $customer->lastName());
        $customer->setBillingAddress($billing);
    }

    public function prefillCheckout(mixed $value, string $input): mixed
    {
        $customer = Customer::current();
        if ($customer === null || ($value !== null && $value !== '')) {
            return $value;
        }

        $default = $customer->defaultAddress();
        if ($default === null) {
            return $value;
        }

        return match ($input) {
            'billing_first_name' => $default->firstName,
            'billing_last_name' => $default->lastName,
            'billing_company' => $default->company,
            'billing_address_1' => $default->address1,
            'billing_address_2' => $default->address2,
            'billing_city' => $default->city,
            'billing_postcode' => $default->postcode,
            'billing_phone' => $default->phone,
            default => $value,
        };
    }
}
