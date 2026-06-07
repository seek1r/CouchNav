// CouchNav - netflix.js

// --------------------
// Script State Flags
// --------------------
let currentFocusIndex = -1;   // user's selected index
let focusableElements = [];   // list of possible selections on the current page
let silentFocus = false;      // flag to disable side effects when changing focus.


// -------------------------------------------
// Gather Focusable Elements in the Document
// -------------------------------------------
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

function updateFocusableElements() {

  const scope = isModalOpen() ? (getModalContainer() || document) : document;
  let selector = isModalOpen() ? SELECTORS.modal : SELECTORS.browse;

  let elements = Array.from(scope.querySelectorAll(selector))
	  .filter(el => el && el.isConnected)
	  .filter(el => {
      const r = safeRect(el);
      return r && r.width > 0 && r.height > 0;
	  });

  // Deduplication: if a focusable component is nested inside another focusable component, keep only the outermost container.
	elements = elements.filter(el => {
		// Guard: keep dropdown items safe
		if (el.matches('[data-uia="dropdown-menu-item"]'))
			return true;

	  return !elements.some(other =>
      other !== el &&
      other.contains(el)
	  );
	});

  focusableElements = elements;

  // clamp index to avoid lost cursor
  if (currentFocusIndex >= focusableElements.length) {
      currentFocusIndex = focusableElements.length - 1;
  }

  return elements;
}


// --------------------
// Navigation Helpers
// --------------------
const HORIZONTAL_BOUND_BUFFER = 10;
const VERTICAL_BOUND_BUFFER = 10;
const VERTICAL_OFFSET_WEIGHT = 2;
const HORIZONTAL_OFFSET_WEIGHT = 3;

function navigate(direction) {
  updateFocusableElements();
  markNavigation();

  // Guard: no focusable elements
	if (!focusableElements.length)
		return;	// do nothing

	// Guard: No element is currently selected
  if (currentFocusIndex === -1) {
    setFocus(0); 	// regardless of direction, set focus to 0.
    return;
  }

  const current = focusableElements[currentFocusIndex];
  const currentRect = safeRect(current);

  // Guard: Currently selected element no longer exists
  if (!currentRect) {
    currentFocusIndex = -1;	// unselect
    return;
  }

  let bestIndex = -1;
  let bestDistance = Infinity;

  focusableElements.forEach((el, i) => {
  	// Guard: element is already selected
		if (i === currentFocusIndex)
			return;

		const rect = safeRect(el);

    // Guard: can't get bounding rectangle for focusableElement.
		if (!rect)
			return;

    let valid = false;
    let dist = Infinity;

		if (direction === "ArrowRight") {
			valid = rect.left > (currentRect.left + HORIZONTAL_BOUND_BUFFER);

			if (valid) {
				dist =
					(rect.left - currentRect.right) +
					(Math.abs(rect.top - currentRect.top) * VERTICAL_OFFSET_WEIGHT);
      }
		}

		if (direction === "ArrowLeft") {
			valid = rect.right < (currentRect.right - HORIZONTAL_BOUND_BUFFER);

			if (valid) {
				dist =
					(currentRect.left - rect.right) +
					(Math.abs(rect.top - currentRect.top) * VERTICAL_OFFSET_WEIGHT);
			}
		}

		if (direction === "ArrowDown") {
			valid = rect.top > (currentRect.top + VERTICAL_BOUND_BUFFER);

			if (valid) {
				dist =
					(rect.top - currentRect.bottom) +
					(Math.abs(rect.left - currentRect.left) * HORIZONTAL_OFFSET_WEIGHT);
			}
    }

		if (direction === "ArrowUp") {
		 	valid = rect.bottom < (currentRect.bottom - VERTICAL_BOUND_BUFFER);
			if (valid) {
				dist =
					(currentRect.top - rect.bottom) +
					(Math.abs(rect.left - currentRect.left) * HORIZONTAL_OFFSET_WEIGHT);
			}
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

function setFocus(index) {
	updateFocusableElements();

	// Guard: ensure parameter is a valid index
	if (index < 0 || index >= focusableElements.length)
		return;

  // clear old nav focus
  const oldEl = focusableElements[currentFocusIndex];
	if (oldEl)
		oldEl.classList.remove("couchnav-focused");

  // set currentIndex to new focused element's index
  currentFocusIndex = index;
  const el = focusableElements[currentFocusIndex];

  // Guard: ensure new focused element exists in the DOM and is connected.
	if (!el || !el.isConnected)
		return;

  el.classList.add("couchnav-focused");

  const rect = safeRect(el);
  // Guard: bounding rect could not be gathered.
	if (!rect)
		return;

  el.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });

  if (!silentFocus)
    handleSpecialFocus(el);
}

function activate() {
	// Guard: activation while no element is selected.
	if (currentFocusIndex < 0)
		return; // do nothing

  const target = focusableElements[currentFocusIndex];
  // Guard: activation when current index is invalid.
	if (!target)
		return;	// do nothing

	// Handle dropdown item click
  if (target.matches('[data-uia="dropdown-menu-item"]')) {
    dispatchClick(target);

    setTimeout(() => {
    	refocusDropdownToggle();
    }, 150);

    return;
  }

  // Handle browse page
	if (!isModalOpen()) {
		const watch = target.querySelector('a[href*="/watch/"]');

		// Goes to netflix.com/title/######## (season/episode selection screen) for selected media preview
		if (watch) {
			const match = watch.href.match(/\/watch\/(\d+)/);

			if (match) {
			  window.location.href = `/title/${match[1]}`;
			  return;
			}
		}

		dispatchClick(target.querySelector('[data-uia="billboard-more-info"]') || target);
		return;
	}

  // Default
  dispatchClick(target.querySelector("a") || target);
}


// -----------------------
// Netflix Modal Helpers
// -----------------------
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


// ----------------------------------------
// Netflix-Specific UI Component Controls
// ----------------------------------------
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

  // re-enable after Netflix settles DOM state
  setTimeout(() => {
    silentFocus = false;
  }, 250);
}

function handleSpecialFocus(el) {
	// Guard: invalid element
	if (!el)
		return;

	// expand episode container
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
  if (el.matches('button[data-uia="dropdown-toggle"]') && !isDropdownOpen()) {
    dispatchClick(el);

    setTimeout(() => {
      updateFocusableElements();

      const first = focusableElements.findIndex(
        x => x.matches('[data-uia="dropdown-menu-item"]')
      );

			if (first !== -1)
				setFocus(first);
    }, 120);
  }
}


// -------------------------------------------
// Suppress Netflix Default Preview Behavior
// -------------------------------------------
let suppressHover = false;
let lastNavTime = 0;

function markNavigation() {
  suppressHover = true;
  lastNavTime = Date.now();
}
// Override mouse hover event, disabling default behavior if hover suppression is enabled
document.addEventListener("mouseover", e => {
	if (!suppressHover)
		return;

  e.stopPropagation();
  e.preventDefault();
}, true);
// On manual mouse move, re-enable default preview behavior
document.addEventListener("mousemove", () => {
	if (Date.now() - lastNavTime < 150)
		return;

  suppressHover = false;
}, { passive: true });


// -------------------
// Keyboard Listener
// -------------------
const NAV_KEYS = [
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    " ",
    "Enter",
    "Escape"
];

document.addEventListener("keydown", e => {
  const tag = document.activeElement?.tagName?.toLowerCase();

  // Guard: ignore shortcuts if user is interacting with input boxes
	if (tag === "input" || tag === "textarea" || document.activeElement?.isContentEditable)
		return;

  // Guard: key pressed is not a navigation key
	if (!NAV_KEYS.includes(e.key))
		return;

	// Guard: if media is fullscreened, ignore navigation controls
	if (document.fullscreenElement)
		return;

  e.preventDefault();
  e.stopPropagation();

  // esc
  if (e.key === "Escape") {
    if (isDropdownOpen()) {
      const toggle = document.querySelector(
        'button[data-uia="dropdown-toggle"]'
      );

			if (toggle)
				dispatchClick(toggle);

	    return;
	  }

    if (isModalOpen()) {
      const close = document.querySelector(
        '[data-uia="previewModal-closebtn"], .previewModal-closebtn'
      );

			if (close)
				dispatchClick(close);

      return;
    }
  }

  // select
  if (e.key === "Enter" || e.key === " ") {
    activate();
    return;
  }

  // arrow keys
	navigate(e.key);

}, { passive: false, capture: true });


// ----------
// Observer
// ----------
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
