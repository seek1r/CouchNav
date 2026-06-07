# CouchNav

CouchNav is a lightweight browser extension designed to bring seamless 2D grid navigation to modern web streaming platforms without requiring a mouse. This tool was purpose-built for home theatre and setups and remote control integration, but can be used as an accessibility tool for users who cannot use a mouse or prefer to browse with the keyboard browsing.

### Why CouchNav?
Modern streaming sites (like YouTube and Netflix) do not provide a native way to navigate with only keys. CouchNav uses a custom **Weighted Spatial Navigation Engine** to solve this problem. It maps user-defined key inputs dynamically across a 2D grid, calculating proximity and penalizing any horizontal or vertical drift to ensure the cursor predictably moves to the next visual card on screen.

## Features
* **Multi-Site Engine:** Automatically adapts targeted selectors depending on the site you are on.
* **Dynamic View Snapping:** Scrolls the hovered element into the center of the screen so you never lose track of your cursor.
* **Input Overrides:** Intercepts keys cleanly on standard browse feeds, but automatically steps aside and relinquishes control the moment you enter **Fullscreen Mode** or click into a **Search Bar**, ensuring existing functionality is still accessible. 

## Supported Sites
* [x] YouTube (Home, Search, and Watch sidebar feeds)
* [x] Netflix (Browse rows, carousels, and slider cards)

## Manual Installation
1. Download the source code or a specific release zip.
2. Extract the files into a dedicated folder.
3. Open Chrome or Edge and navigate to `chrome://extensions/` (or `edge://extensions/`).
4. Enable **Developer mode** (top-right toggle switch).
5. Click **Load unpacked** and select the folder containing your project files.
