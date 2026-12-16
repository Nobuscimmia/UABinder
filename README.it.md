<div align="center">

<img src="docs/logo.png" width="110" alt="Logo di UA Binder">

# UA Binder

**Il tuo raccoglitore di carte, sempre in tasca.**
Collezione, mazzi e prezzi per Union Arena, One Piece Card Game, Pokémon,
Yu-Gi-Oh! e Magic: The Gathering, su Android.

[English](README.md) · **Italiano**

[**⬇ Scarica per Android**](../../releases/latest) · [Come si installa](#scaricare-e-installare)

![Versione](https://img.shields.io/badge/versione-5.1-E62B2E)
![Capacitor](https://img.shields.io/badge/Capacitor-8-119EFF?logo=capacitor&logoColor=white)
![Piattaforma](https://img.shields.io/badge/piattaforma-Android%207.0%2B-3DDC84?logo=android&logoColor=white)
![Giochi](https://img.shields.io/badge/giochi-5-F58A2C)
![Framework](https://img.shields.io/badge/framework-nessuno%20(JS%20puro)-444)

<img src="docs/screenshots/hero.jpg" width="900" alt="UA Binder: giochi, set, carta e statistiche">

</div>

---

## Cos'è

UA Binder è nato come raccoglitore per **Union Arena**, il gioco di carte anime
di Bandai, ed è diventato un tracker per cinque giochi. Scarica le liste
ufficiali delle carte, mostra ogni set come una griglia con le immagini vere e
ti fa aggiungere una carta con un tocco, oppure inquadrandone il codice con la
fotocamera. Poi ti dice quanto hai di ogni set, cosa ti manca, quanto vale la
collezione e se i tuoi mazzi sono completi.

Ogni gioco ha la sua collezione, separata dalle altre. Tutto resta sul
telefono: niente account e niente server, solo i database pubblici delle carte
e, se vuoi, la tua chiave CardTrader per i prezzi.

## Cosa sa fare

| | |
|---|---|
| 🎴 **Cinque giochi** | **Union Arena** (NA, EN Asia, JP) e **One Piece Card Game** (EN, JP) dalle card list ufficiali, **Pokémon** (IT, EN, JP) da TCGdex, **Yu-Gi-Oh!** (TCG) da YGOPRODeck e **Magic: The Gathering** da Scryfall. Ogni gioco ha colore, regole e collezione propri. |
| 📚 **Set e carte** | Scarichi l'elenco dei set e poi solo quelli che collezioni. Completamento per set e per rarità, versioni base e alt-art (★), filtri possedute / mancanti, ricerca per nome o numero e la **vista raccoglitore** con le pagine da 9 tasche. |
| 📷 **Scanner delle carte** | Inquadri il codice della carta: Google ML Kit lo legge sul telefono e l'app trova la carta. Se esistono più versioni, tocchi quella che hai. Funziona anche da una foto o scrivendo il codice, con l'opzione *aggiungi senza chiedere* per scansionare tante carte di fila. |
| 💶 **Prezzi e valore** | Union Arena e One Piece: l'offerta più bassa su CardTrader con il tuo token API personale (NM, nella lingua che scegli). Pokémon e Magic: prezzi Cardmarket, Yu-Gi-Oh!: TCGplayer, scaricati insieme alle carte. Il prezzo che scrivi tu vince sempre. A ogni aggiornamento si salva lo storico dei prezzi. |
| 🗂️ **Le tue copie** | Per ogni copia: condizione (da Mint a Poor, con lo sconto sul valore), lingua e prezzo pagato. Valore e spesa si calcolano da qui. |
| 🃏 **Mazzi** | Regole del mazzo per ogni gioco, *cosa mi manca* con il costo, curva di energia, colori e numero di trigger (Union Arena), **mano di prova** da 7, ricerca avanzata per aggiungere carte, condivisione della lista, **export Excel** e **PDF A4 con 9 carte a grandezza reale** (63×88 mm) per le prove. |
| 📝 **Liste** | **Wishlist** con avvisi di prezzo, **Mancanti** di un set con il costo stimato, **Doppioni** oltre la soglia che scegli (4 per chi gioca, 1 per chi colleziona) e **modalità Fiera**: *cerco / offro* in una schermata, anche offline. |
| 📈 **Statistiche** | Valore della collezione e il suo andamento, spesa (singole + buste) con guadagno o perdita, carte più preziose, variazioni di prezzo, valore per serie e completamento per rarità. |
| 📦 **Aperture buste** | Registri cosa trovi in ogni box: valore contro spesa, alt-art trovate e ogni quante buste ne esce una. |
| 🔔 **Uscite e avvisi** | I prossimi prodotti di ogni gioco. Notifiche facoltative quando una carta della wishlist scende sotto il tuo prezzo o compaiono set nuovi nella card list (controllo all'apertura dell'app, al massimo ogni 6 ore). |
| 🔍 **Ricerca avanzata** | Union Arena: colore, tipo, rarità, energia, BP, costo AP, effetti chiave, trigger, possedute / mancanti. Magic: nome (anche in italiano), testo, colori, tipo, costo di mana, set, artista e ricerche Scryfall libere su tutto il database. |
| 🌐 **Da JP a EN** | Per i set giapponesi di Union Arena l'app collega ogni carta alla sua stampa inglese, così leggi nomi ed effetti in inglese. |
| 💾 **I tuoi dati** | Esporti e importi tutta la collezione in un file JSON, dal menu Condividi di Android. |

## Schermate

<table>
  <tr>
    <td><img src="docs/screenshots/home.jpg" alt="Scelta del gioco"></td>
    <td><img src="docs/screenshots/cards.jpg" alt="Carte di un set"></td>
    <td><img src="docs/screenshots/binder.jpg" alt="Vista raccoglitore"></td>
  </tr>
  <tr>
    <td align="center"><b>Giochi</b>: una collezione per gioco, col suo valore</td>
    <td align="center"><b>Un set</b>: completamento, rarità, +1 con un tocco</td>
    <td align="center"><b>Raccoglitore</b>: pagine da 9, tasche vuote per le mancanti</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/detail.jpg" alt="Scheda della carta"></td>
    <td><img src="docs/screenshots/scanner.jpg" alt="Scanner"></td>
    <td><img src="docs/screenshots/deck.jpg" alt="Mazzo"></td>
  </tr>
  <tr>
    <td align="center"><b>Carta</b>: quantità, prezzo, wishlist, le tue copie</td>
    <td align="center"><b>Scanner</b>: scegli la versione che hai</td>
    <td align="center"><b>Mazzo</b>: 50/50, copie mancanti e quanto costano</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/deck_analysis.jpg" alt="Analisi del mazzo"></td>
    <td><img src="docs/screenshots/fair.jpg" alt="Modalità Fiera"></td>
    <td><img src="docs/screenshots/stats.jpg" alt="Statistiche"></td>
  </tr>
  <tr>
    <td align="center"><b>Analisi del mazzo</b>: curva di energia, colori, trigger</td>
    <td align="center"><b>Fiera</b>: cosa cerchi e cosa offri</td>
    <td align="center"><b>Statistiche</b>: valore, andamento, carte top</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/releases.jpg" alt="Prossime uscite"></td>
    <td><img src="docs/screenshots/packs.jpg" alt="Aperture buste"></td>
    <td><img src="docs/screenshots/pokemon.jpg" alt="Set Pokémon"></td>
  </tr>
  <tr>
    <td align="center"><b>Uscite</b>: i prossimi prodotti con data e prezzo</td>
    <td align="center"><b>Aperture buste</b>: conviene il box?</td>
    <td align="center"><b>Pokémon</b>: carte in italiano da TCGdex</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/onepiece.jpg" alt="Set One Piece"></td>
    <td><img src="docs/screenshots/magic.jpg" alt="Set Magic"></td>
    <td></td>
  </tr>
  <tr>
    <td align="center"><b>One Piece</b>: card list ufficiale (EN / JP)</td>
    <td align="center"><b>Magic</b>: Scryfall, versioni speciali segnate con ★</td>
    <td></td>
  </tr>
</table>

<sub>Schermate fatte con dati di esempio. Le immagini delle carte appartengono ai rispettivi editori e arrivano dai siti ufficiali e dai database pubblici.</sub>

## Scaricare e installare

L'ultima versione si scarica dalla pagina **[Releases](../../releases/latest)**.

### Android 7.0 o successivo

1. Scarica **`UABinder-5.1.apk`** sul telefono (o copialo lì).
2. Aprilo. La prima volta Android chiede di **consentire le installazioni da
   questa fonte** (il browser o il gestore file): attivalo e torna indietro.
3. Tocca **Installa**. Se compare l'avviso di Play Protect, ignoralo: l'app
   non è sul Play Store, quindi Google non la conosce.
4. Apri **UA Binder**. Android chiede la **fotocamera** la prima volta che
   avvii lo scanner, e le **notifiche** solo se le attivi.

### Primi passi

1. Scegli un gioco. L'elenco dei suoi set si scarica da solo (oppure tocca
   **Aggiorna elenco**).
2. Tocca un set per scaricarne le carte, oppure **Scansiona nuovi** per
   scaricare tutti i set che non hai ancora. Bastano i set che collezioni.
3. Tocca **+** su una carta per aggiungere una copia, oppure apri la carta per
   quantità, prezzo e copie. La scheda **Scanner** aggiunge le carte con la
   fotocamera.
4. **Prezzi di Union Arena e One Piece** (facoltativo): prendi un token API
   gratuito su cardtrader.com → profilo → Impostazioni → API, incollalo in
   **⋮ → Token API CardTrader** e tocca **Aggiorna prezzi set aperto**. La prima
   volta l'app ti chiede di confermare quale espansione CardTrader corrisponde
   al set. Il token resta sul telefono. Per Pokémon, Yu-Gi-Oh! e Magic i prezzi
   arrivano da soli.

### I tuoi dati, gli aggiornamenti e i backup

- La collezione sta dentro l'app, sul telefono. **Disinstallando si cancella**:
  prima usa **⋮ → Esporta collezione** e tieni il file JSON
  (**Importa collezione** la riporta indietro).
- Per aggiornare installa il nuovo APK sopra il vecchio: la collezione resta.
- Questo APK è una build *debug*, firmata con la chiave di sviluppo del PC che
  l'ha compilata. Android accetta un aggiornamento solo con la stessa firma: se
  una versione futura viene compilata altrove e non si installa sopra questa,
  esporta la collezione, disinstalla, installa la nuova versione e importala.

## Com'è fatta

UA Binder è una web app (HTML, CSS e JavaScript puri, niente framework, niente
compilazione) impacchettata per Android con **Capacitor 8**. Le richieste online
passano da `CapacitorHttp`, così l'app legge le card list ufficiali senza i
limiti cross-origin del browser.

```
www/
├── index.html        tutte le schermate (pagina unica) e la barra delle schede in basso
├── style.css         tema scuro; il colore d'accento segue il gioco
├── app.js            il cuore: IndexedDB, lettura della card list di Union Arena, prezzi
│                     CardTrader, schermate set / carte / scheda, export e import
├── games.js          i cinque giochi: set, carte, dettagli, regole dei mazzi, codici per
│                     lo scanner, prezzi, prossime uscite, cache delle immagini One Piece
├── features.js       scanner (OCR di ML Kit), liste, statistiche, mazzi, raccoglitore
├── features2.js      copie, avvisi di prezzo e notifiche, ricerca avanzata, uscite,
│                     aperture buste, JP → EN, analisi del mazzo e mano di prova, Fiera
├── export.js         export dei mazzi: Excel (.xlsx) e PDF A4 con 9 carte a grandezza reale
├── lib/              jsPDF 2.5.2, SheetJS 0.18.5 (mini)
└── fonts/            Barlow, Chakra Petch (SIL Open Font License)
capacitor.config.json id dell'app com.nobuscimmia.uabinder, CapacitorHttp attivo
resources/android/    icone dell'app della versione 5.1
docs/                 logo e schermate
```

Plugin nativi: `@capacitor-mlkit/text-recognition` (scanner), `app` (tasto
indietro), `browser` (pagine del sito ufficiale / CardTrader), `filesystem` e
`share` (export, immagini per l'OCR), `haptics`, `local-notifications`.

I dati stanno nel WebView: **IndexedDB** (`uabinder`: set, carte, collezione,
prezzi, storico, mazzi, aperture buste, immagini in cache) e **localStorage**
per le impostazioni.

### Da dove viene questo sorgente

La cartella originale del progetto non era disponibile, quindi **il sorgente è
stato recuperato dall'APK della versione 5.1** (`assets/public` e la
configurazione di Capacitor). Il JavaScript dentro l'APK non è minificato:
è proprio il codice che l'app esegue. Sono stati lasciati fuori solo i file che
Capacitor aggiunge durante la compilazione (`cordova.js`, `cordova_plugins.js`,
`native-bridge.js`). `package.json` elenca i plugin di Capacitor 8 trovati
nell'APK: il runtime di Capacitor contenuto è identico a `@capacitor/android`
8.6.0; le versioni dei plugin sono le ultime 8.x, non lette dall'APK.

La cartella `android/` **non** è inclusa: la genera Capacitor.

## Sviluppo

```powershell
npm install
npx cap add android              # crea android/ (Capacitor 8: minSdk 24, targetSdk 36)
npx cap sync android
npx cap open android             # compila e avvia da Android Studio
```

Dopo `cap add android` servono tre cose che l'APK 5.1 aveva:

1. **Icone:** copia le cartelle di `resources/android/` dentro
   `android/app/src/main/res/` (sovrascrivi).
2. **Permessi** in `android/app/src/main/AndroidManifest.xml`, per lo scanner
   con la fotocamera e per le notifiche:
   ```xml
   <uses-permission android:name="android.permission.CAMERA" />
   <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
   <uses-feature android:name="android.hardware.camera" android:required="false" />
   ```
3. **Versione** in `android/app/build.gradle`: `versionCode 19`,
   `versionName "5.1"` (alzale tutte e due per la prossima uscita).

Per compilare da riga di comando senza Android Studio: `cd android` e poi
`.\gradlew assembleDebug` → `android/app/build/outputs/apk/debug/app-debug.apk`.

`npm run serve` apre l'interfaccia in un browser del PC su
`http://localhost:8198`, comodo per lavorare sulla grafica. Lì però quasi tutti
i siti delle carte rifiutano le richieste (manca `CapacitorHttp`) e lo scanner
non ha il riconoscimento del testo: usa il codice scritto a mano.

## Note

- App personale fatta da un appassionato, non legata a Bandai, The Pokémon
  Company, Konami, Wizards of the Coast o CardTrader. Dati e immagini delle
  carte appartengono ai rispettivi proprietari e arrivano dai siti ufficiali e
  da TCGdex, YGOPRODeck e Scryfall.
- Le richieste ai siti delle carte sono distanziate (e ripetute dopo una pausa
  quando un sito le limita), quindi scaricare tanti set insieme richiede un po'
  di tempo.

---

<div align="center">
<sub>© 2026 Nobuscimmia. Tutti i diritti riservati.</sub>
</div>
