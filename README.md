# Sito Lumentis

Sito statico di una pagina, più l'informativa privacy, nato dalla bozza `lumentis-bozza.html` (v0.1, 23 novembre 2026). Solo HTML, CSS e JavaScript: niente build, niente framework, niente servizi esterni.

## Struttura

```
index.html              la pagina
privacy.html            informativa privacy (testo da inserire)
assets/css/style.css    stili
assets/css/fonts.css    @font-face dei caratteri
assets/js/main.js       animazioni, paesaggio interattivo, menu, modulo contatti
assets/fonts/           Manrope e IBM Plex Mono in woff2, con le licenze OFL
assets/img/favicon.svg  icona del sito, dal simbolo del logo
```

## Vederlo in locale

```bash
python3 -m http.server 8000
```

Poi apri http://localhost:8000. Aprendo `index.html` con doppio clic funziona quasi tutto, ma alcuni browser bloccano i font locali da `file://`.

## Pubblicarlo

Va bene qualsiasi hosting di file statici: basta caricare la cartella così com'è, con `index.html` nella radice.

- **Hosting attuale di lumentis.ca:** il sito di oggi è già statico (`css/main.css`, `css/animations.css`). Si sostituiscono i file; i vecchi fogli di stile in `css/` non servono più.
- **Netlify:** si trascina la cartella su app.netlify.com/drop, poi si collega il dominio.
- **GitHub Pages o Cloudflare Pages:** repository con questi file, pubblicazione dalla radice del ramo principale.

## Modulo contatti

Oggi il modulo controlla i campi e apre il programma di posta di chi scrive, con oggetto e messaggio già compilati per l'indirizzo in `#mail` (andrea@lumentis.ca).

Per ricevere i messaggi senza passare dalla posta di chi scrive, si mette l'indirizzo di un servizio di moduli (per esempio Formspree) o di un endpoint vostro in `data-endpoint` sul tag `<form id="contactForm">` in `index.html`. Il codice manda i campi in POST e mostra conferma o errore. C'è un campo nascosto `_gotcha` contro lo spam. Se si usa un servizio esterno, va citato nell'informativa privacy.

## Da fare prima di pubblicare

- **Informativa privacy:** `privacy.html` ha solo le voci da coprire, tra parentesi quadre. Il modulo raccoglie nome ed email di persone in Canada e in Italia, quindi servono PIPEDA e GDPR.
- **Etichetta "Bozza v0.1":** in fondo a `index.html`, segnata da un commento. Si toglie quando i contenuti sono approvati.
- **Team:** le schede di Gabriella e di Alessio hanno ancora "Testo da completare" e "Ruolo da confermare".
- **Accedi e Crea un account:** puntano alla sezione Prodotti, perché l'app non c'è ancora.
- **Lingua:** il sito è solo in italiano; quello attuale è in inglese e la sede è a Vancouver.
- **Anteprima social:** manca un'immagine `og:image` per i link condivisi.
- **Contenuti:** testi, dati del trial e referto d'esempio sono quelli della bozza, da validare con il team.

## Cosa è cambiato rispetto alla bozza

- CSS e JavaScript spostati in file separati; testi, grafica e animazioni sono gli stessi.
- Font serviti dal sito invece che da Google Fonts: nessuna richiesta a server esterni e niente dati dei visitatori a terzi.
- Titolo, descrizione e tag Open Graph per motori di ricerca e condivisioni; favicon.
- Le sezioni non finiscono più sotto la barra di navigazione quando si clicca un link del menu.
- Modulo contatti funzionante (posta o endpoint), con campi obbligatori e link all'informativa.
- Link PRIVACY del piè di pagina collegato a `privacy.html`.

## Licenze

Manrope e IBM Plex Mono sono distribuiti con la SIL Open Font License 1.1 (testi in `assets/fonts/`).

## www2: the new site beside the old one

This branch (`www2`) holds the new site while `main` still serves lumentis.ca. Netlify
publishes it at www2.lumentis.ca through a branch subdomain (Site configuration →
Build & deploy → Branches and deploy contexts: branch deploys for `www2`; Domain
management → Branch subdomains → `www2`).

The draft keeps search engines out: `robots.txt` disallows everything and both pages
carry `<meta name="robots" content="noindex, nofollow">`.

To make it the real site: remove those two `noindex` lines, restore `robots.txt` to
`Allow: /` with the sitemap, then merge `www2` into `main`. The old files (`css/`,
`images/`, `CV_marino.pdf`, icons, `sitemap.xml`) stay in `main`'s history; links to
`/CV_marino.pdf` stop working unless the file is brought back.
