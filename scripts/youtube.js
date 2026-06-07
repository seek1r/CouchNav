// CouchNav - youtube.js


// --------------------
// Script State Flags
// --------------------
let currentFocusIndex = -1; // index of user's hovered selection
let focusableElements = []; // list of possible selections on the current page


// -------------------------------------------
// Gather Focusable Elements in the Document
// -------------------------------------------
const SELECTORS = "ytd-topbar-logo-renderer, ytd-rich-item-renderer, ytd-compact-video-renderer, yt-lockup-view-model, ytd-video-renderer";

function updateFocusableElements() {

	let elements = Array.from(document.querySelectorAll(SELECTORS))
	  .filter(el => el && el.isConnected)
	  .filter(el => {
			const r = safeRect(el);
			return r && r.width > 0 && r.height > 0;
		});

  // Deduplication: if a focusable component is nested inside another focusable component, keep only the outermost container.
  elements = elements.filter((el) => {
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
}

function activate() {
	// Guard: activation while no element is selected.
	if (currentFocusIndex < 0)
		return; // do nothing

  const target = focusableElements[currentFocusIndex];
  // Guard: activation when current index is invalid.
	if (!target)
		return;	// do nothing

  dispatchClick(target.querySelector("a") || target);
}


// -------------------
// Keyboard Listener
// -------------------
const NAV_KEYS = [
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    " ",
    "Enter"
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

	// select
  if (e.key === "Enter" || e.key === " ") {
    activate();
    return;
  }
  // arrow keys
	navigate(e.key);
}, { passive: false, capture: true });
