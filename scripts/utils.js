// -----------------------
// Dom Helpers
// -----------------------
function safeRect(el) {
    try {
        if (!el || !el.isConnected) return null;
        if (typeof el.getBoundingClientRect !== "function") return null;
        return el.getBoundingClientRect();
    } catch {
        return null;
    }
}

function dispatchClick(element) {
    if (!element || !element.isConnected) return;

    const tag = element.tagName?.toLowerCase();
    if (tag === "a" && element.href) {
        element.click();
        return;
    }

    ["mousedown", "mouseup", "click"].forEach(type => {
        element.dispatchEvent(
            new MouseEvent(type, {
                view: window,
                bubbles: true,
                cancelable: true,
                buttons: 1
            })
        );
    });
}
