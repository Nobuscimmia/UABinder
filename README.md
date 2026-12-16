<div align="center">

<img src="docs/logo.png" width="110" alt="UA Binder logo">

# UA Binder

**Your trading card binder, in your pocket.**
A collection, deck and price tracker for Union Arena, One Piece Card Game,
Pokémon, Yu-Gi-Oh! and Magic: The Gathering, for Android.

**English** · [Italiano](README.it.md)

[**⬇ Download for Android**](../../releases/latest) · [How to install](#download--install)

![Version](https://img.shields.io/badge/version-5.1-E62B2E)
![Capacitor](https://img.shields.io/badge/Capacitor-8-119EFF?logo=capacitor&logoColor=white)
![Platform](https://img.shields.io/badge/platform-Android%207.0%2B-3DDC84?logo=android&logoColor=white)
![Games](https://img.shields.io/badge/games-5-F58A2C)
![Framework](https://img.shields.io/badge/framework-none%20(vanilla%20JS)-444)

<img src="docs/screenshots/hero.jpg" width="900" alt="UA Binder: games, set, card and statistics">

</div>

---

## What it is

UA Binder started as a binder for **Union Arena**, Bandai's anime card game,
and grew into a tracker for five card games. It downloads the official card
lists, shows every set as a grid of real card images and lets you add a card
with one tap, or by pointing the camera at its code. From there it tells you
how much of each set you own, what is missing, what your collection is worth
and whether your decks are complete.

Each game keeps its own separate collection. Everything is stored on the phone:
no account and no server, only the public card databases and, if you want,
your CardTrader key for prices.

> The interface is in Italian. Card names and texts are shown in the language
> of the edition you pick (English, Japanese, Italian for Pokémon…).

## Highlights

| | |
|---|---|
| 🎴 **Five games** | **Union Arena** (NA, EN Asia, JP) and **One Piece Card Game** (EN, JP) from the official card lists, **Pokémon** (IT, EN, JP) from TCGdex, **Yu-Gi-Oh!** (TCG) from YGOPRODeck and **Magic: The Gathering** from Scryfall. Each game has its own colour, rules and collection. |
| 📚 **Sets and cards** | Download the set list, then only the sets you collect. Completion per set and per rarity, base and alt-art versions (★), filters for owned / missing, search by name or number and a **binder view** with 9-pocket pages. |
| 📷 **Card scanner** | Point the camera at the card code: Google ML Kit reads it on the phone and the app finds the card. When a card has more versions, you tap the one you own. Also works from a photo or a typed code, with an optional *add without asking* mode for bulk scanning. |
| 💶 **Prices and value** | Union Arena and One Piece: lowest CardTrader offer through your personal API token (NM, language of your choice). Pokémon and Magic: Cardmarket prices, Yu-Gi-Oh!: TCGplayer, downloaded with the cards. Your own price always wins. Price history is saved at every update. |
| 🗂️ **Your copies** | For every copy: condition (Mint → Poor, with a value discount), language and price paid. Value and spending are calculated from these. |
| 🃏 **Decks** | Deck rules for each game, *what am I missing* with the cost, energy curve, colours and trigger count (Union Arena), **sample hand** of 7, advanced search to add cards, share the list, **Excel export** and **A4 PDF with 9 cards at real size** (63×88 mm) for playtesting. |
| 📝 **Lists** | **Wishlist** with price alerts, **Missing** cards of a set with the estimated cost, **Duplicates** over a threshold you choose (4 for players, 1 for collectors) and **Fair mode**: *I want / I offer* on one screen, also offline. |
| 📈 **Statistics** | Collection value and its trend, money spent (single cards + packs) and gain or loss, most valuable cards, biggest price changes, value per series and completion per rarity. |
| 📦 **Pack openings** | Log what you pull from each box: value against cost, alt-arts found and how many packs per alt-art. |
| 🔔 **Releases and alerts** | Upcoming products for each game. Optional notifications when a wishlist card drops below your price or new sets appear in the card list (checked when you open the app, at most every 6 hours). |
| 🔍 **Advanced search** | Union Arena: colour, type, rarity, energy, BP, AP cost, keyword effects, triggers, owned / missing. Magic: name (Italian too), rules text, colours, type, mana value, set, artist and raw Scryfall queries over the whole database. |
| 🌐 **JP → EN** | For Japanese Union Arena sets the app links each card to its English print, so you can read names and effects in English. |
| 💾 **Your data** | Export and import the whole collection as a JSON file through the Android share menu. |

## Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/home.jpg" alt="Game choice"></td>
    <td><img src="docs/screenshots/cards.jpg" alt="Cards of a set"></td>
    <td><img src="docs/screenshots/binder.jpg" alt="Binder view"></td>
  </tr>
  <tr>
    <td align="center"><b>Games</b>: one collection each, with its value</td>
    <td align="center"><b>A set</b>: completion, rarities, +1 with a tap</td>
    <td align="center"><b>Binder</b>: 9-pocket pages, empty slots for missing cards</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/detail.jpg" alt="Card detail"></td>
    <td><img src="docs/screenshots/scanner.jpg" alt="Scanner"></td>
    <td><img src="docs/screenshots/deck.jpg" alt="Deck"></td>
  </tr>
  <tr>
    <td align="center"><b>Card</b>: quantity, price, wishlist, your copies</td>
    <td align="center"><b>Scanner</b>: pick the version you own</td>
    <td align="center"><b>Deck</b>: 50/50, missing copies and their cost</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/deck_analysis.jpg" alt="Deck analysis"></td>
    <td><img src="docs/screenshots/fair.jpg" alt="Fair mode"></td>
    <td><img src="docs/screenshots/stats.jpg" alt="Statistics"></td>
  </tr>
  <tr>
    <td align="center"><b>Deck analysis</b>: energy curve, colours, triggers</td>
    <td align="center"><b>Fair mode</b>: what you want and what you offer</td>
    <td align="center"><b>Statistics</b>: value, trend, top cards</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/releases.jpg" alt="Upcoming releases"></td>
    <td><img src="docs/screenshots/packs.jpg" alt="Pack openings"></td>
    <td><img src="docs/screenshots/pokemon.jpg" alt="Pokémon set"></td>
  </tr>
  <tr>
    <td align="center"><b>Releases</b>: upcoming products with dates and prices</td>
    <td align="center"><b>Pack openings</b>: is the box worth it?</td>
    <td align="center"><b>Pokémon</b>: Italian cards from TCGdex</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/onepiece.jpg" alt="One Piece set"></td>
    <td><img src="docs/screenshots/magic.jpg" alt="Magic set"></td>
    <td></td>
  </tr>
  <tr>
    <td align="center"><b>One Piece</b>: official card list (EN / JP)</td>
    <td align="center"><b>Magic</b>: Scryfall, with special versions marked ★</td>
    <td></td>
  </tr>
</table>

<sub>Screenshots taken with sample data. Card images belong to their publishers and are loaded from the official sites and public databases.</sub>

## Download & install

Get the latest version from the **[Releases](../../releases/latest)** page.

### Android 7.0+

1. Download **`UABinder-5.1.apk`** on the phone (or copy it there).
2. Open it. The first time, Android asks to **allow installs from this
   source** (your browser or file manager): turn it on and go back.
3. Tap **Install**. Ignore the Play Protect warning, if any: the app is not
   on the Play Store, so Google doesn't know it.
4. Open **UA Binder**. Android asks for the **camera** the first time you start
   the scanner, and for **notifications** only if you turn them on.

### First steps

1. Pick a game. The list of its sets downloads by itself (or tap
   **Aggiorna elenco**).
2. Tap a set to download its cards, or **Scansiona nuovi** to download all the
   sets you don't have yet. You only need the sets you collect.
3. Tap **+** on a card to add a copy, or open the card for quantity, price and
   copies. The **Scanner** tab adds cards with the camera.
4. **Prices for Union Arena and One Piece** (optional): get a free API token on
   cardtrader.com → profile → Settings → API, paste it in **⋮ → Token API
   CardTrader** and tap **Aggiorna prezzi set aperto**. The first time, the app
   asks you to confirm which CardTrader expansion matches the set. The token
   stays on the phone. Pokémon, Yu-Gi-Oh! and Magic prices need nothing.

### Your data, updates and backups

- The collection lives inside the app on the phone. **Uninstalling deletes it**:
  before that, use **⋮ → Esporta collezione** and keep the JSON file
  (**Importa collezione** brings it back).
- To update, install the new APK over the old one: the collection stays.
- This APK is a *debug* build, signed with the development key of the PC that
  built it. Android only accepts an update signed with the same key: if a
  future version is built elsewhere and refuses to install over this one,
  export the collection, uninstall, install the new version and import it.

## How it's built

UA Binder is a web app (plain HTML, CSS and JavaScript, no framework, no build
step) packaged for Android with **Capacitor 8**. Online requests go through
`CapacitorHttp`, so the app can read the official card lists without the
browser's cross-origin limits.

```
www/
├── index.html        every screen (single page) and the bottom tab bar
├── style.css         dark theme; the accent colour follows the game
├── app.js            core: IndexedDB, Union Arena card list reader, CardTrader prices,
│                     sets / cards / detail screens, export and import
├── games.js          the five games: sets, cards, details, deck rules, scanner codes,
│                     prices, upcoming releases, image cache for One Piece
├── features.js       scanner (ML Kit OCR), lists, statistics, decks, binder view
├── features2.js      copies, price alerts and notifications, advanced search, releases,
│                     pack openings, JP → EN, deck analysis and sample hand, fair mode
├── export.js         deck export: Excel (.xlsx) and A4 PDF with 9 real-size cards
├── lib/              jsPDF 2.5.2, SheetJS 0.18.5 (mini)
└── fonts/            Barlow, Chakra Petch (SIL Open Font License)
capacitor.config.json app id com.nobuscimmia.uabinder, CapacitorHttp on
resources/android/    launcher icons of version 5.1
docs/                 logo and screenshots
```

Native plugins: `@capacitor-mlkit/text-recognition` (scanner), `app` (back
button), `browser` (official site / CardTrader pages), `filesystem` and `share`
(export, OCR images), `haptics`, `local-notifications`.

Data is kept in the WebView: **IndexedDB** (`uabinder`: sets, cards, collection,
prices, price history, decks, pack openings, cached images) and
**localStorage** for the settings.

### About this source

The original project folder was not available, so **this source was recovered
from the APK of version 5.1** (`assets/public` and the Capacitor config). The
JavaScript in the APK is not minified, so it is the code the app actually runs.
Only the files Capacitor injects at build time (`cordova.js`,
`cordova_plugins.js`, `native-bridge.js`) were left out. `package.json` lists
the Capacitor 8 plugins found in the APK: the bundled Capacitor runtime is
identical to `@capacitor/android` 8.6.0; the plugin versions are the latest
8.x releases, not read from the APK.

The `android/` folder is **not** included: it is generated by Capacitor.

## Development

```powershell
npm install
npx cap add android              # creates android/ (Capacitor 8: minSdk 24, targetSdk 36)
npx cap sync android
npx cap open android             # build and run from Android Studio
```

After `cap add android`, three things the 5.1 APK had:

1. **Icons:** copy the folders in `resources/android/` into
   `android/app/src/main/res/` (overwrite).
2. **Permissions** in `android/app/src/main/AndroidManifest.xml`, for the
   camera scanner and the notifications:
   ```xml
   <uses-permission android:name="android.permission.CAMERA" />
   <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
   <uses-feature android:name="android.hardware.camera" android:required="false" />
   ```
3. **Version** in `android/app/build.gradle`: `versionCode 19`,
   `versionName "5.1"` (raise both for the next release).

A command-line build without Android Studio: `cd android` then
`.\gradlew assembleDebug` → `android/app/build/outputs/apk/debug/app-debug.apk`.

`npm run serve` opens the interface in a desktop browser at
`http://localhost:8198`, which is handy for layout work. There, though, most
card sites refuse the requests (no `CapacitorHttp`) and the camera scanner has
no text recognition: use the typed code instead.

## Notes

- Personal, fan-made app, not affiliated with Bandai, The Pokémon Company,
  Konami, Wizards of the Coast or CardTrader. Card data and images belong to
  their owners and come from the official sites and from TCGdex, YGOPRODeck and
  Scryfall.
- Requests to the card sites are paced (and retried after a pause when a site
  limits them), so downloading many sets at once takes a while.

---

<div align="center">
<sub>© 2026 Nobuscimmia. All rights reserved.</sub>
</div>
