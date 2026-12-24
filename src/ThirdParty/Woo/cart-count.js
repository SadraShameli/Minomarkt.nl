(function (script) {
    const badge = script?.previousElementSibling;
    if (!(badge instanceof HTMLElement)) return;
    const prefix = `${script?.dataset.cookie}=`;
    const entry = document.cookie
        .split('; ')
        .find((cookie) => cookie.startsWith(prefix));
    const count = Number(entry ? entry.slice(prefix.length) : 0) || 0;
    badge.textContent = String(count);
    badge.dataset.cartCount = String(count);
    badge.hidden = count === 0;
})(document.currentScript);
