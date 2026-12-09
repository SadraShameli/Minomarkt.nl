const root = document.querySelector<HTMLElement>('[data-mino-print-console]');
if (root) {
    void import('~/admin/print-console/mount').then(({ mountPrintConsole }) => {
        mountPrintConsole(root);
    });
}
