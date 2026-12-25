<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Customer\Address;
use App\Customer\BillingAddress;
use App\Customer\Customer;
use App\Helpers\PanelTone;
use App\Helpers\Toast;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\AccountFlashNotice;
use App\ThirdParty\Account\AccountFormGuard;
use App\ThirdParty\Account\MagicLinkReturn;
use App\ThirdParty\Account\Request\AddressRequest;
use App\ThirdParty\Account\SectionPlacement;
use App\ThirdParty\Account\View\AccountPage;
use App\ThirdParty\Account\View\SectionDrawing;
use App\ThirdParty\Account\View\SectionHeading;
use App\ThirdParty\Notifications\Sms\PhoneNumber;

final class AddressSection extends AbstractAccountSection
{
    public const SLUG = 'adres';

    public const ACTION_SAVE = 'mino_address_save';

    public const ACTION_DELETE = 'mino_address_delete';

    public const ACTION_DEFAULT = 'mino_address_default';

    private const string PLACE = 'addresses';

    private ?AddressRequest $refused = null;

    private bool $isSettled = false;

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
        add_action('template_redirect', [$this, 'handle'], 5);
        add_action('woocommerce_save_account_details_errors', [$this, 'checkAccountForm']);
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
        $stored = array_find($addresses, static fn (array $address): bool => $address['id'] === $editingId);

        return $this->view('woocommerce/myaccount/address-book.twig', [
            'addresses' => $addresses,
            'saveFields' => AccountFormGuard::fields(self::ACTION_SAVE),
            'deleteFields' => AccountFormGuard::fields(self::ACTION_DELETE),
            'defaultFields' => AccountFormGuard::fields(self::ACTION_DEFAULT),
            'form' => $stored !== null || $this->refused !== null || (!$this->isSettled && isset($_GET['add'])) ? [
                'isNew' => $stored === null,
                'values' => $this->refused?->entered() ?? $stored ?? ['id' => wp_generate_uuid4()],
                'errors' => $this->refused?->errors() ?? [],
            ] : null,
            'deletingId' => $this->requestedId('delete'),
            'sectionUrl' => self::sectionUrl(),
            'owner' => AccountFormGuard::owner(),
        ]);
    }

    private function requestedId(string $parameter): string
    {
        $value = $this->isSettled ? '' : $_GET[$parameter] ?? '';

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

    public function handle(): void
    {
        $action = array_find([self::ACTION_SAVE, self::ACTION_DELETE, self::ACTION_DEFAULT], AccountFormGuard::isPosted(...));
        if ($action === null) {
            return;
        }

        $request = AddressRequest::fromPost();
        $isAdmitted = AccountFormGuard::admits($action, MagicLinkReturn::Addresses);
        $customer = Customer::current();
        if (!$isAdmitted || $customer === null) {
            $this->refused = $action === self::ACTION_SAVE ? $request : null;

            return;
        }

        match ($action) {
            self::ACTION_SAVE => $this->save($customer, $request),
            self::ACTION_DELETE => $this->delete($customer, $request->id),
            default => $this->makeDefault($customer, $request->id),
        };
    }

    private function save(Customer $customer, AddressRequest $request): void
    {
        if ($request->errors() !== []) {
            $this->refused = $request;
            $this->refuse(self::PLACE);

            return;
        }

        $customer->upsertAddress($request->toAddress($customer));
        $this->finish(Toast::success(__('Adres opgeslagen.', 'minomarkt')));
    }

    private function delete(Customer $customer, string $id): never
    {
        $customer->deleteAddress($id);
        $this->finish(Toast::info(__('Adres verwijderd.', 'minomarkt')));
    }

    private function makeDefault(Customer $customer, string $id): never
    {
        $customer->setDefaultAddress($id);
        $this->finish(Toast::success(__('Standaardadres bijgewerkt.', 'minomarkt')));
    }

    private function finish(Toast $toast): never
    {
        $this->isSettled = true;
        $this->settle(self::PLACE, self::sectionUrl(), $toast);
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

    public function checkAccountForm(): void
    {
        if (PhoneNumber::isInvalid(sanitize_text_field((string) wp_unslash($_POST['mino_addr_phone'] ?? '')))) {
            wc_add_notice(PhoneNumber::invalidMessage(), 'error', ['id' => 'mino_addr_phone']);
        }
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
