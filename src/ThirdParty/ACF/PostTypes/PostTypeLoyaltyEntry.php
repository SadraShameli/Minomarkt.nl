<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\PostTypes;

use App\Core\Content\PostStatus;
use App\ThirdParty\ACF\Base\BasePostType;
use App\ThirdParty\Loyalty\LedgerEntryType;
use App\ThirdParty\Loyalty\LoyaltyAccount;
use App\ThirdParty\Loyalty\LoyaltyEntry;

final class PostTypeLoyaltyEntry extends BasePostType
{
    public const FIELD_CUSTOMER = 'field_mino_loyalty_entry_customer';

    public const FIELD_TYPE = 'field_mino_loyalty_entry_type';

    public const FIELD_POINTS = 'field_mino_loyalty_entry_points';

    public const FIELD_ORDER_ID = 'field_mino_loyalty_entry_order_id';

    public const FIELD_EXPIRES_AT = 'field_mino_loyalty_entry_expires_at';

    public const FIELD_REFERENCE = 'field_mino_loyalty_entry_reference';

    public const REFERENCE_META = 'reference';

    public const POST_STATUS = PostStatus::Private->value;

    private const MANAGE_CAPABILITY = 'manage_options';

    private const VIEW_CAPABILITY = 'manage_woocommerce';

    private const AUTO_DRAFT_STATUS = 'auto-draft';

    private const PUBLISHED_STATUSES = [PostStatus::Publish->value, PostStatus::Future->value];

    public static string $postTypeName = 'mino_loyalty_entry';

    public static string $pluralName = 'Mino Punten';

    public static string $singularName = 'Mino Punten-boeking';

    public static string $slug = 'mino-loyalty-entry';

    public static string $menuIcon = 'dashicons-awards';

    public static bool $showInRest = false;

    public static bool $excludeFromSearch = true;

    public static bool $showInNavMenus = false;

    public static ?bool $deleteWithUser = true;

    /** @var array<string, string> */
    public static array $capabilities = [
        'create_posts' => self::MANAGE_CAPABILITY,
        'delete_others_posts' => self::MANAGE_CAPABILITY,
        'delete_posts' => self::MANAGE_CAPABILITY,
        'delete_private_posts' => self::MANAGE_CAPABILITY,
        'delete_published_posts' => self::MANAGE_CAPABILITY,
        'edit_others_posts' => self::VIEW_CAPABILITY,
        'edit_posts' => self::VIEW_CAPABILITY,
        'edit_private_posts' => self::MANAGE_CAPABILITY,
        'edit_published_posts' => self::MANAGE_CAPABILITY,
        'publish_posts' => self::MANAGE_CAPABILITY,
        'read' => self::VIEW_CAPABILITY,
        'read_private_posts' => self::VIEW_CAPABILITY,
    ];

    public function __construct()
    {
        parent::__construct();

        add_filter('map_meta_cap', self::lockEntry(...), 10, 4);
        add_filter('wp_insert_post_data', self::normalizeAdminSave(...), 10, 2);
        add_filter('acf/pre_load_value', self::loadCustomer(...), 10, 3);
        add_filter('acf/pre_update_value', self::skipCustomerMeta(...), 10, 4);
        add_action('delete_user', self::deleteLedgerBeforeReassign(...), 10, 2);
    }

    protected function addFieldsContent(): void
    {
    }

    protected function addFields(): void
    {
        $choices = [];
        foreach (LedgerEntryType::cases() as $type) {
            $choices[$type->value] = $type->label();
        }

        $this->fields
            ->addUser('customer', [
                'label' => 'Klant',
                'instructions' => 'De klant bij wie deze punten horen.',
                'required' => 1,
                'allow_null' => 0,
                'multiple' => 0,
                'return_format' => 'id',
            ])
            ->setCustomKey(self::FIELD_CUSTOMER)
            ->addSelect('type', [
                'label' => 'Soort',
                'choices' => $choices,
                'required' => 1,
                'allow_null' => 0,
                'return_format' => 'value',
            ])
            ->setCustomKey(self::FIELD_TYPE)
            ->addNumber('points', [
                'label' => 'Punten',
                'instructions' => 'Positief om punten toe te voegen, negatief om punten af te trekken.',
                'required' => 1,
                'step' => 1,
            ])
            ->setCustomKey(self::FIELD_POINTS)
            ->addNumber('order_id', [
                'label' => 'Bestelling',
                'default_value' => 0,
                'min' => 0,
                'step' => 1,
            ])
            ->setCustomKey(self::FIELD_ORDER_ID)
            ->addDateTimePicker('expires_at', [
                'label' => 'Vervalt op',
                'return_format' => 'Y-m-d H:i:s',
            ])
            ->setCustomKey(self::FIELD_EXPIRES_AT)
            ->addText(self::REFERENCE_META, [
                'label' => 'Referentie',
                'instructions' => 'Unieke sleutel van een handmatige correctie via chat of CLI; dezelfde sleutel wordt nooit twee keer geboekt.',
                'readonly' => 1,
            ])
            ->setCustomKey(self::FIELD_REFERENCE)
        ;
    }

    protected function addFieldsRelations(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }

    /**
     * @param array<int, string> $caps
     * @param array<int, mixed>  $args
     * @return array<int, string>
     */
    private static function lockEntry(array $caps, string $cap, int $userId, array $args): array
    {
        if ($cap !== 'edit_post' || !isset($args[0]) || get_post_type($args[0]) !== self::$postTypeName) {
            return $caps;
        }

        return user_can($userId, self::MANAGE_CAPABILITY) ? $caps : ['do_not_allow'];
    }

    /**
     * @param array<string, mixed> $data
     * @param array<string, mixed> $postarr
     * @return array<string, mixed>
     */
    private static function normalizeAdminSave(array $data, array $postarr): array
    {
        if (($data['post_type'] ?? '') !== self::$postTypeName) {
            return $data;
        }

        if (in_array($data['post_status'] ?? '', self::PUBLISHED_STATUSES, true)) {
            $data['post_status'] = self::POST_STATUS;
        }

        $submitted = self::submittedFields($postarr);
        if ($submitted === null) {
            return $data;
        }

        $customerId = absint($submitted[self::FIELD_CUSTOMER] ?? 0);
        if ($customerId > 0 && get_userdata($customerId) !== false) {
            $data['post_author'] = $customerId;
        }

        $type = LedgerEntryType::tryFrom(sanitize_key((string) ($submitted[self::FIELD_TYPE] ?? '')));
        $points = $submitted[self::FIELD_POINTS] ?? '';
        if ($type !== null && is_numeric($points)) {
            $data['post_title'] = LoyaltyAccount::title(
                new LoyaltyEntry($type, (int) $points, 0, '', null),
                (int) ($data['post_author'] ?? 0),
            );
        }

        return $data;
    }

    /**
     * @param array<string, mixed> $postarr
     * @return array<string, mixed>|null
     */
    private static function submittedFields(array $postarr): ?array
    {
        $postId = $_POST['post_ID'] ?? null;
        $fields = $_POST['acf'] ?? null;
        if (!is_numeric($postId) || !is_array($fields) || (int) $postId !== (int) ($postarr['ID'] ?? 0)) {
            return null;
        }

        $fields = wp_unslash($fields);

        return is_array($fields) ? $fields : null;
    }

    /**
     * @param array<string, mixed> $field
     */
    private static function loadCustomer(mixed $value, mixed $postId, array $field): mixed
    {
        if (($field['key'] ?? '') !== self::FIELD_CUSTOMER || !is_numeric($postId)) {
            return $value;
        }

        $post = get_post((int) $postId);
        if (!$post instanceof \WP_Post || $post->post_status === self::AUTO_DRAFT_STATUS || (int) $post->post_author <= 0) {
            return $value;
        }

        return (int) $post->post_author;
    }

    /**
     * @param array<string, mixed> $field
     */
    private static function skipCustomerMeta(mixed $check, mixed $value, mixed $postId, array $field): mixed
    {
        return ($field['key'] ?? '') === self::FIELD_CUSTOMER ? true : $check;
    }

    private static function deleteLedgerBeforeReassign(int $userId, ?int $reassign): void
    {
        if ($reassign === null || $userId <= 0) {
            return;
        }

        $postIds = get_posts([
            'post_type' => self::$postTypeName,
            'author' => $userId,
            'post_status' => PostStatus::Any->value,
            'posts_per_page' => -1,
            'fields' => 'ids',
            'no_found_rows' => true,
        ]);

        foreach ($postIds as $postId) {
            wp_delete_post((int) $postId, true);
        }
    }
}
