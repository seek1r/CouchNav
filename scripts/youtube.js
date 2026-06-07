// CouchNav - youtube.js

let currentFocusIndex = -1; // index of user's hovered selection
let focusableElements = []; // list of possible selections on the current page



// ---- Selectors ----
const SELECTORS = "ytd-topbar-logo-renderer, ytd-rich-item-renderer, ytd-compact-video-renderer, yt-lockup-view-model, ytd-video-renderer";

function getFocusableBox(el) {
    if (!el) return null;

    // climb up to the actual clickable container
    return (
        el.closest("button") ||
        el.closest("a") ||
        el.closest("[role='button']") ||
        el.closest("[tabindex]") ||
        el
    );
}

// ---- Focusable List Builder ----
function updateFocusableElements() {
  // Select a range of potential video components and the logo
  let elements = Array.from(
    document.querySelectorAll(SELECTORS),
  ).filter((el) => {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });

  // Deduplication:
  // If a found component is nested inside another focusable component, keep only the outermost container.
  elements = elements.filter((el) => {
    return !elements.some((other) => other !== el && other.contains(el));
  });

  focusableElements = elements;
  return elements;
}


// ---- Focus Management ---
function setFocus(index) {
  if (focusableElements.length === 0) return;

  if (currentFocusIndex >= 0 && focusableElements[currentFocusIndex]) {
    focusableElements[currentFocusIndex].classList.remove("couchnav-focused");
  }

  currentFocusIndex = index;
  const el = focusableElements[currentFocusIndex];

  if (el) {
    el.classList.add("couchnav-focused");
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

// ---- Navigation ----
function navigate(direction) {
  updateFocusableElements();
  if (focusableElements.length === 0) return;

  if (currentFocusIndex === -1) {
    setFocus(0);
    return;
  }

  const currentEl = focusableElements[currentFocusIndex];
  const currentRect = currentEl.getBoundingClientRect();

  let bestMatchIndex = -1;
  let minDistance = Infinity;

  focusableElements.forEach((el, index) => {
    if (index === currentFocusIndex) return;
    const rect = el.getBoundingClientRect();

    let isValidDirection = false;
    let distance = Infinity;

    // Right Movement Scoring:
    if (direction === 'ArrowRight') {
      isValidDirection = rect.left > currentRect.left + 10;
      if (isValidDirection)
        distance =
          (rect.left - currentRect.right) +         // get absolute distance between the two elements
          Math.abs(rect.top - currentRect.top) * 2; // penalize (2x) significant vertical drift between elements.
    }
    // Left Movement Scoring:
    else if (direction === 'ArrowLeft') {
      isValidDirection = rect.right < currentRect.right - 10;
      if (isValidDirection)
        distance =
          (currentRect.left - rect.right) +         // get absolute distance between elements.
          Math.abs(rect.top - currentRect.top) * 2; // penalize (2x) significant vertical drift between elements.
    }
    // Down Movement Scoring:
    else if (direction === 'ArrowDown') {
      isValidDirection = rect.top > currentRect.top + 10;
      if (isValidDirection)
        distance =
          (rect.top - currentRect.bottom) +           // get absolute distance between elements.
          Math.abs(rect.left - currentRect.left) * 3; // penalize (3x) signficant horizontal drift between elements.
    }
    // Up Movement Scoring:
    else if (direction === 'ArrowUp') {
      isValidDirection = rect.bottom < currentRect.bottom - 10;
      if (isValidDirection)
        distance =
          (currentRect.top - rect.bottom) +           // get absolute distance between elements.
          Math.abs(rect.left - currentRect.left) * 3; // penalize (3x) signficant horizontal drift between elements.
    }

    if (isValidDirection && distance < minDistance) {
      minDistance = distance;
      bestMatchIndex = index;
    }
  });

  if (bestMatchIndex !== -1) {
    setFocus(bestMatchIndex);
  }
}

// Handles key inputs
document.addEventListener(
  "keydown",
  (e) => {
    // Guard: ignore shortcuts if you are interacting with input boxes
    const activeTag = document.activeElement.tagName.toLowerCase();
    if (
      activeTag === "input" ||
      activeTag === "textarea" ||
      document.activeElement.isContentEditable
    ) {
      return;
    }

    const navKeys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "];

    if (navKeys.includes(e.key)) {
      if (!document.fullscreenElement) {
        e.preventDefault();
        e.stopPropagation();

        if (e.key === " ") {
          if (currentFocusIndex >= 0 && focusableElements[currentFocusIndex]) {
            const target = focusableElements[currentFocusIndex];

            // Cascading link selector checking newer and legacy configurations
            const link =
              target.querySelector("a.ytLockupViewModelContentImage") ||
              target.querySelector("a.ytLockupViewModelTitle") ||
              target.querySelector('a[href^="/watch"]') ||
              target.querySelector("a#logo") ||
              target.querySelector("a");

            if (link && link.href) {
              window.location.href = link.href;
              currentFocusIndex = -1;
            }
          }
        } else {
          navigate(e.key);
        }
      }
    }
  },
  { passive: false, capture: true },
);
