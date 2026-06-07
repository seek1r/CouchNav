// CouchNav - netflix.js

let currentFocusIndex = -1;   // user's selected index
let focusableElements = [];   // list of possible selections on the current page
let silentFocus = false;      // flag to disable side effects when moving cursor.


// ---- DOM Helpers ----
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


// ---- Mode Detection ----
function getModalContainer() {
    return document.querySelector(
        ".previewModal--wrapper.detail-modal," +
        ".focus-trap-wrapper.previewModal--wrapper," +
        ".jawBoneContainer"
    );
}

function isModalOpen() {
    return !!getModalContainer();
}

function isDropdownOpen() {
    return !!document.querySelector('[data-uia="dropdown-menu"]');
}


// ---- Selectors ----
const SELECTORS = {
    browse: `
        .slider-item,
        .title-card,
        [data-uia="billboard-more-info"],
        [data-uia="play-button"]
    `,
    modal: `
        a[data-uia="play-button"],
        button[data-uia="dropdown-toggle"],
        [data-uia="dropdown-menu-item"],
        [role="menuitem"],
        [data-uia="section-expand"],
        .episode-item,
        .titleCardList--container,
        [data-uia="previewModal-closebtn"],
        .previewModal-closebtn
    `
};


// ---- Focusable List Builder ----
function updateFocusableElements() {
    const scope = isModalOpen() ? (getModalContainer() || document) : document;

    let selector = isModalOpen() ? SELECTORS.modal : SELECTORS.browse;

    let elements = Array.from(scope.querySelectorAll(selector))
        .filter(el => el && el.isConnected)
        .filter(el => {
            const r = safeRect(el);
            return r && r.width > 0 && r.height > 0;
        });

    // prevent structural duplicates but KEEP dropdown items safe
    elements = elements.filter(el => {
        if (el.matches('[data-uia="dropdown-menu-item"]')) return true;

        return !elements.some(other =>
            other !== el &&
            other.contains(el)
        );
    });

    focusableElements = elements;

    // clamp index to avoid "lost cursor"
    if (currentFocusIndex >= focusableElements.length) {
        currentFocusIndex = focusableElements.length - 1;
    }

    return elements;
}


// ---- Focus Management ----
function clearFocus() {
    const el = focusableElements[currentFocusIndex];
    if (el) el.classList.remove("couchnav-focused");
}

function setFocus(index) {
    updateFocusableElements();

    if (
        index < 0 ||
        index >= focusableElements.length
    ) return;

    clearFocus();

    currentFocusIndex = index;

    const el = focusableElements[currentFocusIndex];

    if (!el || !el.isConnected) return;

    el.classList.add("couchnav-focused");

    const rect = safeRect(el);
    if (!rect) return;

    el.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

    if (!silentFocus) {
        handleSpecialFocus(el);
    }
}


// ---- Netflix special UI rules ----
function refocusDropdownToggle() {
    const toggle = document.querySelector(
        'button[data-uia="dropdown-toggle"]'
    );

    if (!toggle) return;

    silentFocus = true;

    updateFocusableElements();

    const idx = focusableElements.findIndex(el => el === toggle);

    currentFocusIndex = -1;

    setFocus(idx !== -1 ? idx : 0);

    // re-enable after Netflix settles DOM
    setTimeout(() => {
        silentFocus = false;
    }, 250);
}

function handleSpecialFocus(el) {
    if (!el) return;

    /* EXPAND EPISODES */
    if (el.matches('[data-uia="section-expand"]')) {
        const before = document.querySelectorAll('.episode-item').length;

        dispatchClick(el);

        setTimeout(() => {
            updateFocusableElements();

            let count = 0;

            for (let i = 0; i < focusableElements.length; i++) {
                if (focusableElements[i].matches('.episode-item')) {
                    count++;
                    if (count > before) {
                        setFocus(i);
                        return;
                    }
                }
            }
        }, 300);

        return;
    }

    // auto open dropdown
    if (
        el.matches('button[data-uia="dropdown-toggle"]') &&
        !isDropdownOpen()
    ) {
        dispatchClick(el);

        setTimeout(() => {
            updateFocusableElements();

            const first = focusableElements.findIndex(
                x => x.matches('[data-uia="dropdown-menu-item"]')
            );

            if (first !== -1) setFocus(first);
        }, 120);
    }
}

// ---- Navigation ----
function navigate(direction) {
    updateFocusableElements();

    if (!focusableElements.length) return;

    if (currentFocusIndex === -1) {
        setFocus(0);
        return;
    }

    const current = focusableElements[currentFocusIndex];
    const currentRect = safeRect(current);

    if (!currentRect) {
        currentFocusIndex = -1;
        return;
    }

    let bestIndex = -1;
    let bestDistance = Infinity;

    focusableElements.forEach((el, i) => {
        if (i === currentFocusIndex) return;

        const rect = safeRect(el);
        if (!rect) return;

        let valid = false;
        let dist = Infinity;

        if (direction === "ArrowRight") {
            valid = rect.left > currentRect.left + 10;
            if (valid)
                dist = (rect.left - currentRect.right) +
                       Math.abs(rect.top - currentRect.top) * 2;
        }

        if (direction === "ArrowLeft") {
            valid = rect.right < currentRect.right - 10;
            if (valid)
                dist = (currentRect.left - rect.right) +
                       Math.abs(rect.top - currentRect.top) * 2;
        }

        if (direction === "ArrowDown") {
            valid = rect.top > currentRect.top + 10;
            if (valid)
                dist = (rect.top - currentRect.bottom) +
                       Math.abs(rect.left - currentRect.left) * 3;
        }

        if (direction === "ArrowUp") {
            valid = rect.bottom < currentRect.bottom - 10;
            if (valid)
                dist = (currentRect.top - rect.bottom) +
                       Math.abs(rect.left - currentRect.left) * 3;
        }

        if (valid && dist < bestDistance) {
            bestDistance = dist;
            bestIndex = i;
        }
    });

    if (bestIndex !== -1) {
        setFocus(bestIndex);
        return;
    }

    // fallback safety (prevents lost cursor)
    updateFocusableElements();

    if (focusableElements.length) {
        setFocus(
            Math.min(currentFocusIndex, focusableElements.length - 1)
        );
    }
}


// ---- Activation ----
function activate() {
    if (currentFocusIndex < 0) return;

    const target = focusableElements[currentFocusIndex];

    if (!target) return;


    if (target.matches('[data-uia="dropdown-menu-item"]')) {
        dispatchClick(target);

        setTimeout(() => {
            refocusDropdownToggle();
        }, 150);

        return;
    }

    if (!isModalOpen()) {
        const watch = target.querySelector('a[href*="/watch/"]');

        if (watch) {
            const match = watch.href.match(/\/watch\/(\d+)/);

            if (match) {
                window.location.href = `/title/${match[1]}`;
                return;
            }
        }

        dispatchClick(
            target.querySelector('[data-uia="billboard-more-info"]') ||
            target
        );

        return;
    }

    dispatchClick(target.querySelector("a") || target);
}

// ---- Key Handler ----
document.addEventListener(
    "keydown",
    e => {
        const tag =
            document.activeElement?.tagName?.toLowerCase();

        if (
            tag === "input" ||
            tag === "textarea" ||
            document.activeElement?.isContentEditable
        ) return;

        const keys = [
            "ArrowUp",
            "ArrowDown",
            "ArrowLeft",
            "ArrowRight",
            " ",
            "Enter",
            "Escape"
        ];

        if (!keys.includes(e.key)) return;

        if (document.fullscreenElement) return;

        e.preventDefault();
        e.stopPropagation();

        if (e.key === "Escape") {
            if (isDropdownOpen()) {
                const toggle = document.querySelector(
                    'button[data-uia="dropdown-toggle"]'
                );

                if (toggle) dispatchClick(toggle);

                return;
            }

            if (isModalOpen()) {
                const close = document.querySelector(
                    '[data-uia="previewModal-closebtn"], .previewModal-closebtn'
                );

                if (close) dispatchClick(close);

                return;
            }
        }

        if (e.key === "Enter" || e.key === " ") {
            activate();
            return;
        }

        navigate(e.key);
    },
    {
        passive: false,
        capture: true
    }
);


// ---- Observer ----
new MutationObserver(() => {
  new MutationObserver(() => {
      if (silentFocus) return;

      updateFocusableElements();

      if (currentFocusIndex === -1 && focusableElements.length) {
          const play = focusableElements.findIndex(el =>
              el.matches('a[data-uia="play-button"]')
          );

          setFocus(play !== -1 ? play : 0);
      }
  });
}).observe(document.body, {
    childList: true,
    subtree: true
});
