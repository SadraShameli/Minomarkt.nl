<?php

declare(strict_types=1);

namespace App\Forms\Admin;

use App\Core\Bootable;
use App\Forms\FormControl;
use App\Forms\FormEntryChange;
use App\Forms\FormEntryCriteria;
use App\Forms\FormEntryFilter;
use App\Forms\FormEntryOperation;
use App\Forms\FormEntryStatus;
use App\Forms\FormEntryStorageUnavailable;
use App\Forms\FormEntryStore;
use App\Forms\FormEntryWorkflowOperation;
use App\Forms\FormKind;
use App\Forms\FormSubmission;
use Timber\Timber;

final class FormEntriesPage implements Bootable
{
    public const string SLUG = 'mino-aanvragen';

    public const string VIEW = 'overzicht';

    public const string KIND = 'formulier';

    private const string ENTRY = 'aanvraag';

    private const string CAPABILITY = 'manage_woocommerce';

    private const string CHANGE_ACTION = 'mino_form_entry_change';

    private const string OPERATION = 'operation';

    private const int MENU_POSITION = 56;

    private const string LOG_FORMAT = '[Mino Forms] %s %s';

    public function __construct(
        private readonly FormEntryStore $store = new FormEntryStore(),
        private readonly FormEntryChange $change = new FormEntryChange(),
    ) {
    }

    public function boot(): void
    {
        add_action('admin_menu', [$this, 'register']);
        add_action('admin_post_' . self::CHANGE_ACTION, [$this, 'change']);
    }

    /**
     * @param array<string, int|string> $arguments
     */
    public static function url(array $arguments = []): string
    {
        return add_query_arg(['page' => self::SLUG, ...$arguments], admin_url('admin.php'));
    }

    public static function entryUrl(int $entryId): string
    {
        return self::url([self::ENTRY => $entryId]);
    }

    public function register(): void
    {
        $title = __('Aanvragen', 'minomarkt');
        $unread = current_user_can(self::CAPABILITY) ? $this->unread() : 0;
        $hook = add_menu_page(
            $title,
            $title . ($unread > 0 ? sprintf(' <span class="awaiting-mod"><span aria-hidden="true">%1$d</span><span class="screen-reader-text">%2$s</span></span>', $unread, esc_html(sprintf(_n('%d ongelezen', '%d ongelezen', $unread, 'minomarkt'), $unread))) : ''),
            self::CAPABILITY,
            self::SLUG,
            [$this, 'render'],
            'dashicons-email-alt',
            self::MENU_POSITION,
        );
        add_action('load-' . $hook, [$this, 'load']);
    }

    private function unread(): int
    {
        global $wpdb;

        $showedErrors = $wpdb->suppress_errors();
        try {
            return $this->store->count(new FormEntryCriteria([FormKind::Catering, FormKind::Contact], filter: FormEntryFilter::Unread))
                + $this->store->count(new FormEntryCriteria(FormKind::cases(), FormEntryStatus::Doubtful));
        } catch (FormEntryStorageUnavailable $error) {
            error_log(sprintf(self::LOG_FORMAT, $error->getMessage(), $wpdb->last_error));

            return 0;
        } finally {
            $wpdb->suppress_errors($showedErrors);
        }
    }

    public function load(): void
    {
        $operation = FormEntryOperation::tryFrom($this->bulkAction());
        if ($operation === null) {
            return;
        }

        check_admin_referer('bulk-inzendingen');
        $changed = 0;
        foreach ((array) ($_GET[FormEntriesTable::SELECTION] ?? []) as $id) {
            $entry = $this->store->find((int) $id);
            $changed += $entry !== null && $operation->isAllowed($entry) && $this->change->apply($entry, $operation) ? 1 : 0;
        }

        wp_safe_redirect(self::url([self::VIEW => FormEntriesView::requested()->value, 'gewijzigd' => $changed]));
        exit;
    }

    public function render(): void
    {
        global $wpdb;

        try {
            $this->renderRequested();
        } catch (FormEntryStorageUnavailable $error) {
            error_log(sprintf(self::LOG_FORMAT, $error->getMessage(), $wpdb->last_error));
            echo (string) Timber::compile('admin/forms/unavailable.twig', ['title' => __('Aanvragen', 'minomarkt')]);
        }
    }

    private function renderRequested(): void
    {
        $entryId = $_GET[self::ENTRY] ?? null;
        if (is_numeric($entryId)) {
            $this->renderEntry((int) $entryId);

            return;
        }

        $table = new FormEntriesTable($this->store, FormEntriesView::requested());
        $table->prepare_items();
        ob_start();
        $table->views();
        $views = (string) ob_get_clean();
        ob_start();
        $table->search_box(__('Zoeken', 'minomarkt'), 'mino-aanvragen');
        $table->display();
        $rows = (string) ob_get_clean();

        echo (string) Timber::compile('admin/forms/list.twig', [
            'title' => __('Aanvragen', 'minomarkt'),
            'views' => $views,
            'rows' => $rows,
            'slug' => self::SLUG,
            'viewName' => self::VIEW,
            'view' => FormEntriesView::requested()->value,
            'changed' => is_numeric($_GET['gewijzigd'] ?? null) ? (int) $_GET['gewijzigd'] : null,
        ]);
    }

    public function change(): void
    {
        $entryId = is_numeric($_POST[self::ENTRY] ?? null) ? (int) $_POST[self::ENTRY] : 0;
        check_admin_referer(self::nonce($entryId));
        if (!current_user_can(self::CAPABILITY)) {
            wp_die(esc_html__('Geen toegang.', 'minomarkt'), '', ['response' => 403]);
        }

        $requested = is_string($_POST[self::OPERATION] ?? null) ? $_POST[self::OPERATION] : '';
        $operation = FormEntryOperation::tryFrom($requested) ?? FormEntryWorkflowOperation::tryFrom($requested);
        $entry = $this->store->find($entryId);
        $isChanged = $entry !== null && match (true) {
            $operation instanceof FormEntryOperation => $operation->isAllowed($entry) && $this->change->apply($entry, $operation),
            $operation instanceof FormEntryWorkflowOperation => $operation->isAllowed($entry, null) && $this->store->saveWorkflow($entryId, $operation->updated($entry->workflow, null)),
            default => false,
        };

        $isGone = $operation instanceof FormEntryOperation && $operation !== FormEntryOperation::Restore;
        wp_safe_redirect($isChanged && $isGone ? self::url(['gewijzigd' => 1]) : self::entryUrl($entryId));
        exit;
    }

    private function renderEntry(int $entryId): void
    {
        $entry = $this->store->find($entryId);
        if ($entry !== null && FormEntryOperation::Read->isAllowed($entry)) {
            $this->store->apply($entryId, FormEntryOperation::Read);
            $entry = $this->store->find($entryId);
        }

        echo (string) Timber::compile('admin/forms/entry.twig', [
            'entry' => $entry,
            'phone' => $entry?->first(FormControl::Phone),
            'operations' => $entry !== null ? $this->operations($entry) : [],
            'operationName' => self::OPERATION,
            'entryName' => self::ENTRY,
            'actionUrl' => admin_url('admin-post.php'),
            'action' => self::CHANGE_ACTION,
            'nonce' => self::nonce($entryId),
            'listUrl' => self::url(),
        ]);
    }

    /**
     * @return list<FormEntryOperation|FormEntryWorkflowOperation>
     */
    private function operations(FormSubmission $entry): array
    {
        return array_values(array_filter(
            [
                ...($entry->status === FormEntryStatus::Active ? [FormEntryWorkflowOperation::Handle, FormEntryWorkflowOperation::Reopen] : []),
                FormEntryOperation::Unread, FormEntryOperation::Restore, FormEntryOperation::Spam, FormEntryOperation::Trash, FormEntryOperation::Delete,
            ],
            static fn (FormEntryOperation|FormEntryWorkflowOperation $operation): bool => $operation instanceof FormEntryOperation
                ? $operation->isAllowed($entry)
                : $operation->isAllowed($entry, null),
        ));
    }

    private function bulkAction(): string
    {
        foreach (['action', 'action2'] as $name) {
            $value = $_GET[$name] ?? '';
            if (is_string($value) && $value !== '' && $value !== '-1') {
                return $value;
            }
        }

        return '';
    }

    private static function nonce(int $entryId): string
    {
        return self::CHANGE_ACTION . '_' . $entryId;
    }
}
