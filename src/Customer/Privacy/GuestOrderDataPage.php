<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

use App\Core\Bootable;
use App\Core\Http\PostRequest;
use App\Order\OrderQuery;
use App\ThirdParty\Notifications\Sms\PhoneNumber;
use Timber\Timber;

final class GuestOrderDataPage implements Bootable
{
    private const string SLUG = 'mino-klantgegevens';

    private const string PARENT = 'woocommerce';

    private const string CAPABILITY = 'manage_woocommerce';

    private const string ACTION = 'mino_guest_order_data';

    private const string PHONE = 'mino_phone';

    private const string ERASE = 'mino_erase';

    private const string CHECKED = 'mino_checked';

    private const string FILE_NAME = 'klantgegevens.html';

    private const int AFTER_WOOCOMMERCE = 60;

    public function __construct(private readonly OrderErasure $erasure = new OrderErasure())
    {
    }

    public function boot(): void
    {
        add_action('admin_menu', [$this, 'register'], self::AFTER_WOOCOMMERCE);
        add_action('admin_post_' . self::ACTION, [$this, 'download']);
    }

    public function register(): void
    {
        $title = __('Klantgegevens', 'minomarkt');
        add_submenu_page(self::PARENT, $title, $title, self::CAPABILITY, self::SLUG, [$this, 'render']);
    }

    public function render(): void
    {
        $entered = '';
        $phone = null;
        $result = null;
        $needsCheck = false;
        if (isset($_POST[self::PHONE])) {
            check_admin_referer(self::ACTION);
            $entered = PostRequest::text(self::PHONE);
            $phone = PhoneNumber::fromInput($entered);
            if ($phone !== null && PostRequest::bool(self::ERASE)) {
                $needsCheck = !PostRequest::bool(self::CHECKED);
                $result = $needsCheck ? null : $this->erasure->erase(OrderQuery::guestIdsWithPhone($phone));
            }
        }

        echo (string) Timber::compile('admin/privacy/guest-orders.twig', [
            'title' => __('Klantgegevens', 'minomarkt'),
            'entered' => $entered,
            'isSearched' => $entered !== '',
            'isValid' => $phone !== null,
            'needsCheck' => $needsCheck,
            'result' => $result,
            'items' => $phone !== null ? $this->items($phone) : [],
            'downloadUrl' => admin_url('admin-post.php'),
            'action' => self::ACTION,
            'phoneName' => self::PHONE,
            'eraseName' => self::ERASE,
            'checkedName' => self::CHECKED,
            'toolUrl' => current_user_can('erase_others_personal_data') ? admin_url('erase-personal-data.php') : '',
        ]);
    }

    public function download(): void
    {
        check_admin_referer(self::ACTION);
        $phone = PhoneNumber::fromInput(PostRequest::text(self::PHONE));
        if (!current_user_can(self::CAPABILITY) || $phone === null) {
            wp_die(esc_html__('Geen toegang.', 'minomarkt'), '', ['response' => 403]);
        }

        nocache_headers();
        header('Content-Type: text/html; charset=utf-8');
        header(sprintf('Content-Disposition: attachment; filename="%s"', self::FILE_NAME));
        echo (string) Timber::compile('admin/privacy/export.twig', ['phone' => $phone->e164(), 'items' => $this->items($phone)]);
        exit;
    }

    /**
     * @return list<PersonalDataItem>
     */
    private function items(PhoneNumber $phone): array
    {
        $items = [];
        foreach (OrderQuery::guestIdsWithPhone($phone) as $orderId) {
            $order = wc_get_order($orderId);
            if ($order instanceof \WC_Order) {
                $items[] = OrderPersonalData::of($order);
            }
        }

        return $items;
    }
}
