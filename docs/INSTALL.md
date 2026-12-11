# Install C4br

**Firefox and Chrome stores: under review.** Until C4br is listed, install it from here. It takes a
minute, and you can switch to the store version later.

| | **Firefox** (140 or newer) | **Chrome, Edge, Brave** |
|---|---|---|
| **1. Download** | [**c4br-firefox.xpi**](https://github.com/mx8820M/C4br/releases/latest/download/c4br-firefox.xpi) | [**c4br-chrome.zip**](https://github.com/mx8820M/C4br/releases/latest/download/c4br-chrome.zip), then unzip it into a folder you keep |
| **2. Install** | Firefox asks right away: **Continue to installation** → **Add** | Open `chrome://extensions` → turn on **Developer mode** (top right) → **Load unpacked** → choose the unzipped folder |
| **3. Pin it** | Puzzle piece in the toolbar → ⚙ next to C4br → **Pin to Toolbar** | Puzzle piece in the toolbar → the pin next to C4br |
| **Stays installed?** | Yes: it is signed by Mozilla | Yes. Chrome may remind you that developer-mode extensions are on; that is expected |

**4. Connect it to CompeteR.** Open [ext.competer.xyz/extension](https://ext.competer.xyz/extension),
sign in, and click **Connect**. C4br opens its own small window: confirm there.

**That's it.** C4br starts with access to no website. It asks, one site at a time, when you first
fill something there. The number on its toolbar icon counts the items you approved and haven't
posted yet; click it to see them.

---

- **Updating before the listing:** download again and repeat step 2 (Chrome: unzip over the same
  folder, then click the reload arrow on the C4br card).
- **"Manifest file is missing"** in Chrome: you picked the zip, or GitHub's *Download ZIP* of the
  source code. Pick the **unzipped `c4br-chrome.zip`** folder, the one with `manifest.json` in it.
- **Firefox says it blocked the installation:** click **Continue to installation**. Firefox asks
  this for every add-on that isn't from addons.mozilla.org.
- **Once listed:** the store links replace both columns, and updates install by themselves.
- **Check a download:** every release has `SHA256SUMS`, and the packages rebuild byte for byte from
  the source ([extension/README.md](../extension/README.md#build-from-source-for-add-on-reviewers)).
- What C4br may do and where data goes: [TRANSPARENCY.md](TRANSPARENCY.md), [PRIVACY.md](../PRIVACY.md).
