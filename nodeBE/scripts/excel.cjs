const ExcelJS = require('exceljs');
// Excel di riepilogo per chi segue il progetto: `npm run docs:excel` dopo ogni attività.
const path = require('node:path');
const OUT = path.join(__dirname, '../../flutter/docs/GuidaTour_Ruoli_e_Funzionalita.xlsx');
const wb = new ExcelJS.Workbook();
const fill = (c) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + c } });
const border = { style: 'thin', color: { argb: 'FFD5D9DE' } };
const box = { top: border, left: border, bottom: border, right: border };
const col = (n) => String.fromCharCode(64 + n);

function sheet(title, intro, headers, rows, widths) {
  const ws = wb.addWorksheet(title, {
    views: [{ state: 'frozen', xSplit: 1, ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws.getCell('A1').value = title;
  ws.getCell('A1').font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FF1F2A37' } };
  ws.mergeCells(2, 1, 2, headers.length);
  ws.getCell('A2').value = intro;
  ws.getCell('A2').font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF5B6470' } };
  ws.getCell('A2').alignment = { wrapText: true, vertical: 'top' };
  ws.getRow(2).height = 30;
  headers.forEach((h, i) => {
    const c = ws.getCell(4, i + 1);
    c.value = h;
    c.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = fill('1F2A37');
    c.border = box;
    c.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
  });
  ws.getRow(4).height = 32;
  rows.forEach((row, r) => {
    row.forEach((v, i) => {
      const c = ws.getCell(r + 5, i + 1);
      c.value = v;
      c.font = { name: 'Arial', size: 10, bold: i === 0 };
      c.border = box;
      c.alignment = { wrapText: true, vertical: 'top' };
      if (i === 0) c.fill = fill('F7EFE3');
    });
    // Excel non adatta l'altezza da solo con il testo a capo.
    const lines = Math.max(...row.map((v, i) => Math.ceil(String(v).length / (widths[i] * 1.05))));
    ws.getRow(r + 5).height = Math.max(18, lines * 14 + 4);
  });
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + rows.length, column: headers.length } };
  return ws;
}

function colours(ws, ref, rules) {
  ws.addConditionalFormatting({
    ref,
    rules: rules.map(([text, c], i) => ({
      type: 'cellIs', operator: 'equal', formulae: [`"${text}"`], priority: i + 1,
      style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FF' + c } } },
    })),
  });
}
const YES = [['Sì', 'D9F0DF'], ['No', 'F8D9D6'], ['Con accesso', 'FDEFC8']];
const PRO = 'Scopri, Tour, Scheda tour, Panoramica, I miei tour, Assegnazioni, Richieste, Account (dal pallino in alto a destra)';

const wsR = sheet('Ruoli', "Situazione dell'app al 5 novembre 2026, ricavata dal codice. Scheda tour = pagina che si apre toccando un tour.",
  ['Ruolo', 'Approvazione admin', 'Pagine visibili', 'Cosa può fare', 'Cosa non può fare', 'Accesso rapido di prova'], [
  ['Visitatore (senza account)', 'No: non serve un account', "Scopri, Tour, Scheda tour, Accesso/Registrazione (pulsante giallo LOGIN in alto a destra). Preferiti portano all'accesso",
    'Cercare e filtrare i tour; scegliere città e lingua; inviare una richiesta di prenotazione; iscriversi a WhatsApp; registrarsi',
    'Salvare preferiti; usare il carrello; vedere lo storico', 'Non serve'],
  ['Turista', 'No: attivo subito dopo la registrazione', 'Scopri, Tour, Scheda tour, Preferiti, Carrello e richieste (icona del carrello), Account (dal pallino in alto a destra)',
    'Tutto quello del visitatore; salvare i preferiti; inviare più richieste dal carrello; vedere storico e stato delle richieste; modificare il profilo',
    'Pubblicare tour; aprire dashboard, richieste ricevute e assegnazioni', 'Turista'],
  ['Guida turistica', 'Sì: fino ad allora è un turista', PRO,
    'Pubblicare, modificare ed eliminare le proprie visite; generare QR e locandina; confermare o rifiutare le richieste; proporre tour ad altri professionisti; accettare o rifiutare le proposte',
    'Pubblicare pacchetti o servizi accessori; proporre visite guidate a un accompagnatore; toccare tour e richieste altrui', 'Guida'],
  ['Accompagnatore turistico', 'Sì: fino ad allora è un turista', PRO,
    'Pubblicare, modificare ed eliminare attività di accompagnamento; generare QR e locandina; gestire richieste; accettare o rifiutare proposte di accompagnamento o pacchetti',
    "Pubblicare visite guidate, pacchetti o testi su beni culturali; presentarsi come guida abilitata (l'avviso compare nel modulo e nella scheda pubblica)", 'Accompagnatore'],
  ['Tour operator', 'Sì: fino ad allora è un turista', PRO, 'Le stesse funzioni della guida; pubblicare pacchetti completi con cena, transfer, biglietti, hotel o esperienze food',
    'Toccare tour e richieste altrui', 'Tour operator'],
  ['Admin', 'No: lo nomina il gestore da Supabase', 'Scopri, Tour, Scheda tour, Preferiti, Carrello e richieste, Gestione (Panoramica, Professionisti, Tour, Approvazioni, WhatsApp), Account dal pallino (account di prova con ruolo turista)',
    'Vedere i numeri della piattaforma; approvare o rifiutare le registrazioni; sospendere e riattivare i professionisti; eliminare qualunque tour; consultare e revocare i consensi WhatsApp; usare le funzioni del proprio ruolo',
    'Pubblicare tour, se il ruolo è turista; leggere i dati personali delle richieste (vede solo i totali)', 'Admin'],
], [26, 24, 44, 58, 50, 18]);

// Sì in verde (ruolo da approvare), No in grigio.
wsR.addConditionalFormatting({
  ref: 'B5:B10',
  rules: [
    { type: 'beginsWith', operator: 'beginsWith', text: 'Sì', priority: 1,
      style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFDEFC8' } }, font: { bold: true } } },
    { type: 'beginsWith', operator: 'beginsWith', text: 'No', priority: 2,
      style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFEEF0F2' } } } },
  ],
});

// Regola unica: guide, accompagnatori e tour operator ottengono il ruolo solo con
// l'approvazione dell'admin; prima (o se rifiutati) sono turisti.
wsR.getCell(12, 1).value = "Un utente può avere più ruoli professionali (guida, accompagnatore, tour operator), scelti in registrazione e approvati insieme dall'admin con un'unica approvazione. Finché non è approvato (o se rifiutato) è un turista e in Account vede lo stato della richiesta. Le regole si sommano: chi è anche guida o tour operator non ha i limiti dell'accompagnatore; i pacchetti richiedono il ruolo tour operator.";
wsR.mergeCells(12, 1, 12, 6);
wsR.getCell(12, 1).font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF5B6470' } };
wsR.getCell(12, 1).alignment = { wrapText: true, vertical: 'top' };
wsR.getRow(12).height = 46;

const roles = ['Visitatore', 'Turista (e professionisti non approvati)', 'Guida', 'Accompagnatore', 'Tour operator', 'Admin (ruolo turista)'];
const P = 'Sì', N = 'No', L = 'Con accesso';
const pages = [
  ['Scopri (home)', P, P, P, P, P, P],
  ['Tour (ricerca)', P, P, P, P, P, P],
  ['Scheda tour', P, P, P, P, P, P],
  ['Accesso / Registrazione', P, N, N, N, N, N],
  ['Preferiti', L, P, N, N, N, P],
  ['Carrello e richieste inviate (icona del carrello)', L, P, N, N, N, P],
  ['Richieste ricevute (voce Richieste)', N, N, P, P, P, N],
  ['Panoramica', N, N, P, P, P, N],
  ['I miei tour', N, N, P, P, P, N],
  ['Modulo tour', N, N, P, P, P, N],
  ['QR e locandina (PDF da scaricare o stampare)', N, N, P, P, P, N],
  ['Assegnazioni', N, N, P, P, P, N],
  ['Gestione: panoramica, professionisti, tour, approvazioni, WhatsApp', N, N, N, N, N, P],
  ['Account e profilo (foto e ruoli inclusi): dal pallino in alto a destra se collegati, dal pulsante LOGIN se visitatori (non è più una voce del menu)', L, P, P, P, P, P],
  ['FAQ (dal footer)', P, P, P, P, P, P],
];
colours(sheet('Pagine per ruolo', 'Sì = visibile. Con accesso = la voce porta alla pagina di login. No = non disponibile.',
  ['Pagina', ...roles], pages, [32, 15, 20, 15, 15, 15, 15]), `B5:G${4 + pages.length}`, YES);

const ops = [
  ['Cercare tour e inviare richieste', P, P, P, P, P, P],
  ['Iscriversi a WhatsApp', P, P, P, P, P, P],
  ['Salvare preferiti', N, P, N, N, N, P],
  ['Inviare richieste dal carrello', N, P, N, N, N, P],
  ['Scegliere la data del tour (scheda, carrello, richiesta)', P, P, P, P, P, P],
  ['Pubblicare e modificare propri tour', N, N, P, 'Solo accompagnamento', P, N],
  ['Più date per tour (anche ogni settimana, max 60)', N, N, P, P, P, N],
  ['Pubblicare visite guidate', N, N, P, N, P, N],
  ['Pubblicare pacchetti con accessori', N, N, N, N, P, N],
  ['Generare QR e locandina PDF', N, N, P, P, P, N],
  ['Confermare o rifiutare richieste', N, N, P, P, P, N],
  ['Proporre tour ad altri professionisti', N, N, P, 'Sì (da decidere)', P, N],
  ['Ricevere proposte', N, N, P, 'Solo accompagnamento e pacchetti', P, N],
  ['Chiedere ruoli professionali dal profilo', N, P, P, P, P, P],
  ['Recuperare la password (link via email)', N, P, P, P, P, P],
  ['Approvare registrazioni', N, N, N, N, N, P],
  ['Sospendere o riattivare professionisti', N, N, N, N, N, P],
  ['Eliminare tour di altri', N, N, N, N, N, P],
  ['Consultare consensi WhatsApp', N, N, N, N, N, P],
];
colours(sheet('Operazioni per ruolo', "Regole imposte dal backend, non solo dall'app.",
  ['Operazione', ...roles], ops, [38, 16, 20, 18, 18, 16, 16]), `B5:G${4 + ops.length}`, YES);

const tests = [
  ['Backend online', 'Account di prova', 1, 'Superato', 'Ruoli corretti'],
  ['Backend online', 'Visitatore', 5, 'Superato', 'Lettura pubblica, 401 sulle aree riservate, nessun dato privato leggibile da Supabase'],
  ['Backend online', 'Turista', 3, 'Superato', 'Preferiti, carrello, storico, nessun accesso professionale'],
  ['Backend online', 'Guida', 8, 'Superato', 'Tour, richieste, cessione, dati altrui protetti'],
  ['Backend online', 'Accompagnatore', 7, 'Superato', 'Categorie, parole riservate, pacchetti, proposte'],
  ['Backend online', 'Tour operator', 3, 'Superato', 'Pacchetti pubblicati da tour operator approvato'],
  ['Backend online', 'Ruoli dal profilo', 5, 'Superato', 'Togliere subito, aggiungere con approvazione, rifiuto che mantiene i ruoli, turista che chiede un ruolo, nessuna scrittura diretta'],
  ['Backend online', 'Gestione (admin)', 4, 'Superato', 'Panoramica ed elenchi; accesso negato agli altri ruoli; eliminazione tour, sospensione e riattivazione'],,
  ['Backend online', 'Più ruoli', 5, 'Superato', 'Guida + accompagnatore: visite e accompagnamenti senza blocchi, niente pacchetti, cessioni, elenchi per ruolo.'],
  ['Backend online', 'Professionista non approvato', 3, 'Superato', 'Guida rifiutata: niente funzioni professionali, preferiti, carrello e richieste come turista, assente dagli elenchi'],
  ['Backend online', 'Admin', 3, 'Superato', 'Registrazioni, consensi, limiti del ruolo'],
  ['Backend online', 'Tentativi di scavalcare i ruoli', 6, 'Superato', 'Revoca consensi provata solo su id inesistente: nel database non ci sono consensi'],
  ['Backend online', 'Date multiple', 6, 'Superato', 'Tour con più date in ordine; ricerca per data; richiesta e carrello con la data (data estranea rifiutata); modifica delle date senza toccare gli altri campi; tour con la sola data; limiti'],
  ['Backend online', 'Foto profilo', 5, 'Superato', 'Caricamento, rimozione, cartelle altrui, formato e indirizzi esterni'],
  ['Backend online', 'Pagine SEO', 12, 'Superato', 'npm run test:site: titolo, descrizione, canonical, hreflang, JSON-LD Event e ItemList, 404 e 410 noindex, sitemap senza [TEST], robots, immagini, API invariate'],
  ['App Flutter', 'Pagine, intestazione e footer, FAQ, copertina, una sola intestazione dopo login, home senza guide, professionisti non approvati come turisti, più ruoli e registrazione multipla, ruoli dal profilo, login senza cambio pagina, menu lingua, carrello e richieste, approvazioni, Gestione admin, Account e profilo, pallino, ritaglio foto, lettura delle foto (JPG vero, foto grandi ridotte, file non validi), locandina PDF, blocchi, link QR, date multiple, foto per tour, data leggibile, barra Prenota, ricerca dalla home sulla voce Tour, destinazioni dei pulsanti, ritorno ai tour dalla scheda, privacy e termini, elimina account, indietro tra le voci, foto per città, contrasto dei colori, recupero password, layout', 132, 'Superato', 'Totale della suite app, inclusi layout responsive e smoke test. Non clicca sul sito reale'],
  ['Non coperto', 'Prova end-to-end nel browser', 0, 'Da provare', 'Clic reali sul sito pubblicato'],
];
const wsT = sheet('Test', 'Esiti del 10 novembre 2026. Comandi backend: npm run test:roles e npm run test:site (cartella nodeBE).',
  ['Area', 'Gruppo', 'N. test', 'Esito', 'Note'], tests, [20, 34, 10, 14, 76]);
const lt = 4 + tests.length;
wsT.getCell(lt + 1, 2).value = 'Totale test';
wsT.getCell(lt + 1, 3).value = { formula: `SUM(C5:C${lt})`, result: tests.reduce((a, t) => a + t[2], 0) };
for (const n of [2, 3]) wsT.getCell(lt + 1, n).font = { name: 'Arial', size: 10, bold: true };

const F = 'Da fare';
const todo = [
  [1, 'MVP', 'QR funzionanti', 'Link al sito attuale con apertura diretta del tour e conteggio scansioni. Con un dominio definitivo i QR già stampati vanno rifatti', 'Fatto'],
  [2, 'MVP', 'Date multiple per tour', 'Fino a 60 date per tour, aggiunte una per una o ogni settimana; stesso link e QR finché ci sono date; data scelta da carrello e richiesta; posti per uscita (migrazione 0009)', 'Fatto'],
  [3, 'MVP', 'Notifiche email', "Oggi gli avvisi sono solo dentro l'app", F],
  [4, 'MVP', 'Locandina PDF', 'A4 con foto, QR, prezzo e organizzatore; pulsanti Scarica PDF e Stampa', 'Fatto'],
  [5, 'MVP', 'SEO', 'Pagine HTML dal backend: home, città, città + categoria, tour (IT/EN/ES), sitemap, robots.txt, dati strutturati Event, 404/410. Da portare sul dominio definitivo e inviare a Google Search Console', 'Fatto'],
  [6, 'MVP', 'Privacy e termini', 'Fatte: informativa e termini (IT/EN/ES) dal footer e accanto a ogni consenso; Elimina account in Account. Migrazione 0010 attiva. Mancano: titolare e email in app_config.dart, revisione di un legale', 'In corso'],
  [7, 'MVP', 'Admin completo', 'Area Gestione: panoramica, sospensione professionisti, eliminazione tour, approvazioni, consensi (migrazione 0007)', 'Fatto'],
  [8, 'MVP', 'Recupero password', "Password dimenticata? nel login: email con link, al ritorno si sceglie la nuova password (IT/EN/ES). Da provare con un'email vera; l'indirizzo del sito deve stare tra i Redirect URLs di Supabase", 'Fatto'],
  [9, 'MVP', 'Conferma email e rimozione accessi rapidi', 'Da fare prima del lancio', F],
  [10, 'MVP', 'Hosting sempre attivo', 'Render free si addormenta, i QR devono essere sempre raggiungibili', 'Da decidere'],
  [11, 'Fase 2', 'Strutture partner', 'QR dedicati e statistiche', F],
  [12, 'Fase 2', 'Invio WhatsApp', 'Oggi si raccoglie solo il consenso', F],
  [13, 'Fase 2', 'Login Google e Facebook', "Oggi solo pulsanti 'in arrivo'", F],
  [14, 'Fase 2A', 'Ricerca accompagnatori dai tour operator', 'Previsto dal documento', F],
  [15, 'Fase 3', 'Piani a pagamento', 'Free, Premium, Business', F],
  [16, 'Fase 3', 'Collaborazione tour operator e guide', 'Stati proposta, vista, scaduta, richiesta informazioni', F],
  [17, 'Fase 4', 'Pagamenti online', 'Solo dopo verifica legale', F],
  [18, 'Fase 5', 'App sugli store', 'Android e iOS', F],
];
const wsD = sheet('Da sviluppare', 'Priorità e fase dal documento BRD v0.8, stato verificato sul codice. La colonna Stato si può aggiornare.',
  ['N.', 'Fase', 'Attività', 'Note', 'Stato'], todo, [6, 10, 40, 72, 16]);
const ld = 4 + todo.length;
for (let r = 5; r <= ld; r++) {
  wsD.getCell(r, 5).dataValidation = { type: 'list', allowBlank: false, formulae: ['"Da fare,In corso,Fatto,Da decidere"'] };
}
colours(wsD, `E5:E${ld}`, [['Fatto', 'D9F0DF'], ['In corso', 'FDEFC8'], ['Da decidere', 'FDEFC8']]);
['Da fare', 'In corso', 'Fatto', 'Da decidere'].forEach((s, i) => {
  const r = ld + 2 + i;
  wsD.getCell(r, 3).value = s;
  wsD.getCell(r, 3).font = { name: 'Arial', size: 10, bold: true };
  wsD.getCell(r, 4).value = { formula: `COUNTIF($E$5:$E$${ld},C${r})`, result: todo.filter((t) => t[4] === s).length };
  wsD.getCell(r, 4).font = { name: 'Arial', size: 10 };
  wsD.getCell(r, 4).alignment = { horizontal: 'left' };
});

const O = 'Owner';
const dec = [
  ['Dominio definitivo per i QR', 'Serve per non ristampare le locandine', O, ''],
  ['Documenti richiesti ad accompagnatori e tour operator', 'Domanda aperta BRD §24', O, ''],
  ["Attività consentite all'accompagnatore", 'Domanda aperta BRD §24', O, ''],
  ['Verifica documentale delle guide', "Oggi c'è solo l'approvazione admin", O, ''],
  ["L'accompagnatore può proporre tour ad altri?", 'Il BRD gli riconosce solo la ricezione; oggi può farlo', O, ''],
  ['Tour operator e accompagnatori: Fase 2 o Fase 3?', 'Domanda aperta BRD §24', O, ''],
  ['Struttura partner: account proprio o gestione admin?', 'Consiglio: partire da admin con QR dedicato', O, ''],
  ['Repository privato', 'Con GitHub Free, Pages va spostato altrove', O, ''],
  ['Architettura del BRD', 'Il BRD cita Spring Boot, Angular ed EC2: va aggiornato', O, ''],
];
const wsQ = sheet('Decisioni aperte', "Colonna Decisione da compilare (celle gialle). Esempio per la prima riga: un dominio come 'guidatour.app'.",
  ['Tema', 'Perché conta', 'Chi decide', 'Decisione'], dec, [50, 56, 14, 36]);
for (let r = 5; r < 5 + dec.length; r++) wsQ.getCell(r, 4).fill = fill('FFF9C4');

// Una riga per ogni attività completata, la più recente in alto.
// Firme degli endpoint, per ricrearli su AWS (API Gateway + Lambda).
const ALL = 'Tutti (anche senza account)';
const LOGGED = 'Tutti gli utenti collegati';
const PROS = 'Guida, Accompagnatore, Tour operator (approvati)';
const ADM = 'Solo Admin (is_admin)';
const OPT = 'Opzionale';
const REQ = 'Obbligatoria';
const NONE = 'Nessuna';
const NOTUSED = "Non usato dall'app";
const AFTER_LOGIN = 'Dopo il login (caricamento dati, tutte le pagine)';
const E401 = '401 senza token o token non valido';
const E403P = '403 se non professionista approvato';
const E403A = '403 se non admin';
const SEO_NOTE = 'Oggi: HTML generato a ogni richiesta, Cache-Control public max-age=300, tour [TEST] esclusi.';
const endpoints = [
  // Sistema
  ['Sistema', 'GET', '/health', '—', 'Controllo che il servizio sia attivo', 'Nessuna (health check di Render/AWS)', ALL, NONE, '—', '—', '200 {status:"ok"}', '—', '—', 'Health check del target / del Load Balancer'],
  // Tour
  ['Tour', 'GET', '/tours/options', 'costanti in services/tours.ts', 'Valori ammessi nei form: città, categorie, lingue, servizi accessori', NOTUSED, ALL, NONE, '—', '—', '200 {cities[], categories[], languages[], accessories[]}', '—', '—', "Statico: l'app oggi ha gli stessi valori nel codice"],
  ['Tour', 'GET', '/tours', 'tours.listTours', 'Elenco tour con filtri; di default solo tour con date future', "Avvio app, Scopri, Tour (ricerca), scelta della città; I miei tour (con guideId e includePast)", ALL, OPT, 'query: q (max 100), city, category, language, guideId (uuid), from, to (ISO datetime), includePast (bool), limit (1-200, default 100)', '—', '200 {tours: Tour[]}; 400 parametri non validi', '—', 'tours (select)', 'Lettura pubblica: RLS tours_select_all'],
  ['Tour', 'GET', '/tours/:id', 'tours.getTourWithGuide', 'Un tour con il profilo pubblico del suo autore', 'Scheda tour aperta da link o QR (/tour/:id)', ALL, OPT, 'path: id', '—', '200 Tour + guide (profilo pubblico); 404', '—', 'tours, public_profiles (vista)', 'Il profilo pubblico non contiene email'],
  ['Tour', 'POST', '/tours', 'tours.createTour (+ tourBlockReason)', 'Pubblica un nuovo tour', 'Modulo tour (nuovo)', PROS + '. Accompagnatore solo categoria Accompagnamento e senza testi su beni culturali; servizi accessori (pacchetto) solo Tour operator', REQ,
    '—', 'title (3-120), city, category, language (enum), duration (1-40), dates[] (1-60 ISO datetime) oppure start, price (0-100000), meetingPoint (3-200), description (max 5000), seats (1-1000), accessories[] (enum, max 10)',
    '201 Tour; 400 dati non validi o nessuna data; 422 nessuna data futura o regola di ruolo violata; ' + E401 + '; ' + E403P, '—', 'profiles, tours (insert)', 'Regole di ruolo nel backend (BR-014D/G, BRD §13.4) + RLS tours_insert_own'],
  ['Tour', 'PATCH', '/tours/:id', 'tours.updateTour (+ tourBlockReason)', 'Modifica parziale di un proprio tour', 'Modulo tour (modifica)', PROS + ', solo sui propri tour', REQ, 'path: id', 'stessi campi di POST /tours, tutti facoltativi', '200 Tour; 403 tour di altri; 404; 422 regola di ruolo violata; ' + E401, '—', 'profiles, tours (update)', 'RLS tours_update_own'],
  ['Tour', 'DELETE', '/tours/:id', 'tours.deleteTour', 'Elimina un proprio tour', 'I miei tour', "Autore del tour (qualunque utente collegato, ma solo sui propri)", REQ, 'path: id', '—', '204; 404 se non esiste o non è proprio; ' + E401, '—', 'tours (delete; a cascata richieste, preferiti, carrello, proposte)', 'RLS tours_delete_own'],
  ['Tour', 'POST', '/tours/:id/visit', 'tours.recordView (scan=false)', 'Conta una visita della scheda', 'Scheda tour (all’apertura)', ALL, OPT, 'path: id', '—', '204', '60 al minuto per IP', 'RPC record_tour_view', 'I contatori si toccano solo con la funzione DB'],
  ['Tour', 'POST', '/tours/:id/scan', 'tours.recordView (scan=true)', 'Conta una scansione del QR', 'Scheda tour (aperta dal QR); QR e locandina (prova scansione)', ALL, OPT, 'path: id', '—', '204', '60 al minuto per IP', 'RPC record_tour_view', ''],
  ['Tour', 'POST', '/tours/:id/requests', 'requests.createRequest', 'Richiesta di prenotazione non vincolante', 'Scheda tour (modulo di richiesta)', ALL, OPT, 'path: id', 'name (2-100), email, phone (max 30), people (1-100), message (max 2000), start (ISO datetime, facoltativa: deve essere una delle prossime date)', '201 {id}; 404 tour; 422 tour passato o data non valida', '5 al minuto per IP', 'tours, booking_requests (insert)', "L'id lo genera il backend: RLS permette l'insert anonimo ma non la rilettura"],
  ['Tour', 'GET', '/tours/:id/requests', 'requests.listReceived', 'Richieste ricevute per un proprio tour', NOTUSED, 'Autore del tour', REQ, 'path: id', '—', '200 {requests: BookingRequest[]}; ' + E401, '—', 'booking_requests', 'RLS requests_select'],
  // Guide
  ['Guide', 'GET', '/guides', 'profiles.listProfessionals', 'Profili pubblici dei professionisti approvati', 'Avvio app; I miei tour (scelta del destinatario di una proposta)', ALL, OPT, 'query: role (turista|guida|accompagnatore|tourOperator)', '—', '200 {guides: PublicProfile[]}', '—', 'public_profiles (vista)', 'Niente email; solo approvati'],
  ['Guide', 'GET', '/guides/:id', 'profiles.getPublicProfile', 'Un profilo pubblico', NOTUSED, ALL, OPT, 'path: id', '—', '200 PublicProfile; 404', '—', 'public_profiles (vista)', ''],
  // Profilo
  ['Profilo', 'GET', '/me', 'profiles.getMyProfile', 'Profilo completo dell’utente collegato', AFTER_LOGIN, LOGGED, REQ, '—', '—', '200 Profile (ruoli, stato approvazione, isAdmin…); 404; ' + E401, '—', 'profiles', 'RLS profiles_select_own'],
  ['Profilo', 'PATCH', '/me', 'profiles.updateMyProfile', 'Modifica nome, bio, lingue, città, foto', 'Account > Modifica profilo (anche cambio/rimozione foto)', LOGGED, REQ, '—', 'name (2-100), bio (max 2000), languages[] (1-10, enum), city (enum), avatarUrl (url del bucket avatars o null) — tutti facoltativi', '200 Profile; 422 indirizzo foto non valido; ' + E401, '—', 'profiles (update)', 'Ruolo, verifica e admin non modificabili (RLS + trigger)'],
  ['Profilo', 'PUT', '/me/roles', 'profiles.requestRoles', 'Ruoli professionali: togliere vale subito, aggiungere passa dall’approvazione admin', 'Account > Modifica profilo', LOGGED, REQ, '—', 'roles[] (guida|accompagnatore|tourOperator, max 3)', '200 Profile; ' + E401, '—', 'RPC request_roles', ''],
  // Turista
  ['Turista', 'GET', '/me/requests', 'requests.listSent', 'Richieste inviate con il loro stato', AFTER_LOGIN + '; Carrello e richieste', 'Turista, Admin (in pratica chi non è professionista)', REQ, '—', '—', '200 {requests: BookingRequest[]}; ' + E401, '—', 'booking_requests, tours', ''],
  ['Turista', 'GET', '/me/favorites', 'tourist.listFavorites', 'Tour preferiti', AFTER_LOGIN + '; Preferiti', 'Turista, Admin', REQ, '—', '—', '200 {tours: Tour[]}; ' + E401, '—', 'favorites, tours', 'RLS favorites_own'],
  ['Turista', 'PUT', '/me/favorites/:tourId', 'tourist.addFavorite', 'Aggiunge ai preferiti (idempotente)', 'Scheda tour; card dei tour in Scopri, Tour e Preferiti', 'Turista, Admin', REQ, 'path: tourId', '—', '204; ' + E401, '—', 'favorites (upsert)', ''],
  ['Turista', 'DELETE', '/me/favorites/:tourId', 'tourist.removeFavorite', 'Toglie dai preferiti', 'Scheda tour; card dei tour in Scopri, Tour e Preferiti', 'Turista, Admin', REQ, 'path: tourId', '—', '204; ' + E401, '—', 'favorites (delete)', ''],
  ['Turista', 'GET', '/me/cart', 'tourist.getCart', 'Contenuto del carrello con subtotali e totale', AFTER_LOGIN + '; Carrello', 'Turista, Admin', REQ, '—', '—', '200 {items: [{tourId, people, start, tour, subtotal}], total}; ' + E401, '—', 'cart_items, tours', 'RLS cart_items_own'],
  ['Turista', 'POST', '/me/cart', 'tourist.addToCart', 'Aggiunge un tour al carrello', 'Scheda tour (Aggiungi al carrello)', 'Turista, Admin', REQ, '—', 'tourId, people (1-100, default 2), start (ISO datetime, facoltativa)', '201 Cart; ' + E401, '—', 'cart_items (upsert)', ''],
  ['Turista', 'PATCH', '/me/cart/:tourId', 'tourist.updateCartItem', 'Cambia persone o data di una voce', 'Carrello', 'Turista, Admin', REQ, 'path: tourId', 'people (1-100) e/o start (ISO datetime): almeno uno', '200 Cart; 404 non nel carrello; ' + E401, '—', 'cart_items (update)', ''],
  ['Turista', 'DELETE', '/me/cart/:tourId', 'tourist.removeFromCart', 'Toglie una voce dal carrello', 'Carrello', 'Turista, Admin', REQ, 'path: tourId', '—', '200 Cart; ' + E401, '—', 'cart_items (delete)', ''],
  ['Turista', 'POST', '/me/cart/checkout', 'tourist.checkout', 'Trasforma il carrello in richieste di prenotazione e lo svuota', 'Carrello (Invia richieste)', 'Turista, Admin', REQ, '—', 'phone (max 30), message (max 2000)', '201 {requestIds[]}; 422 carrello vuoto o tour senza date; ' + E401, '—', 'cart_items, booking_requests (insert), tours', 'Da fare in transazione su AWS'],
  // Professionista
  ['Professionista', 'GET', '/me/dashboard', 'dashboard.getDashboard', 'Tour futuri con persone richieste e avvisi di overbooking/sovrapposizione', NOTUSED + ' (la Panoramica usa i dati già caricati)', PROS, REQ, '—', '—', '200 {tours: TourStats[], alerts: string[]}; ' + E401 + '; ' + E403P, '—', 'tours, booking_requests', ''],
  ['Notifiche', 'GET', '/me/notifications', 'notifications.listNotifications', 'Avvisi dell’utente', AFTER_LOGIN + ' (professionisti); Panoramica', PROS, REQ, 'query: unread (bool, default false)', '—', '200 {notifications: [{id, message, createdAt, readAt}]}; ' + E401, '—', 'notifications', 'Le notifiche le scrivono trigger del DB'],
  ['Notifiche', 'POST', '/me/notifications/read', 'notifications.markRead', 'Segna tutti gli avvisi come letti', 'Panoramica (Segna tutto come letto)', PROS, REQ, '—', '—', '204; ' + E401, '—', 'notifications (update)', 'RLS notifications_update_own'],
  ['Notifiche', 'POST', '/me/notifications/:id/read', 'notifications.markRead', 'Segna un avviso come letto', 'Panoramica', PROS, REQ, 'path: id', '—', '204; ' + E401, '—', 'notifications (update)', ''],
  ['Richieste', 'GET', '/requests/received', 'requests.listReceived', 'Richieste ricevute su tutti i propri tour', AFTER_LOGIN + ' (professionisti); Richieste ricevute', PROS, REQ, '—', '—', '200 {requests: BookingRequest[]}; ' + E401 + '; ' + E403P, '—', 'booking_requests, tours', 'RLS requests_select'],
  ['Richieste', 'PATCH', '/requests/:id', 'requests.setRequestStatus', 'Conferma o rifiuta una richiesta', 'Richieste ricevute', PROS + ', solo richieste dei propri tour', REQ, 'path: id', 'status (inviata|confermata|rifiutata)', '200 BookingRequest; 404 non trovata o di altri; ' + E401 + '; ' + E403P, '—', 'booking_requests (update)', 'RLS requests_update_owner'],
  ['Assegnazioni', 'GET', '/assignments', 'assignments.listAssignments', 'Proposte di cessione inviate e ricevute', AFTER_LOGIN + ' (professionisti); Assegnazioni', PROS + ' (vede solo quelle in cui è mittente o destinatario)', REQ, '—', '—', '200 {assignments: Assignment[]}; ' + E401 + '; ' + E403P, '—', 'assignments, public_profiles', 'RLS assignments_select'],
  ['Assegnazioni', 'POST', '/assignments', 'assignments.proposeAssignment', 'Propone un proprio tour a un altro professionista', 'I miei tour (Proponi a un collega)', PROS + ', solo propri tour; visite guidate non proponibili a chi è solo accompagnatore', REQ, '—', 'tourId, toGuideId (uuid)', '201 Assignment; 422 a se stessi o visita guidata ad accompagnatore; ' + E401 + '; ' + E403P, '—', 'tours, public_profiles, assignments (insert)', 'RLS assignments_insert'],
  ['Assegnazioni', 'POST', '/assignments/:id/respond', 'assignments.respondAssignment', 'Accetta o rifiuta una proposta ricevuta', 'Assegnazioni', 'Destinatario della proposta (solo se in stato proposto)', REQ, 'path: id', 'accept (bool)', '200 Assignment; 409 non trovata o non più modificabile; ' + E401, '—', 'assignments (update)', 'RLS assignments_respond'],
  ['Assegnazioni', 'POST', '/assignments/:id/cancel', 'assignments.cancelAssignment', 'Annulla una proposta inviata', 'Assegnazioni', 'Mittente della proposta (stato proposto o accettato)', REQ, 'path: id', '—', '200 Assignment; 409; ' + E401, '—', 'assignments (update)', 'RLS assignments_owner_close'],
  ['Assegnazioni', 'POST', '/assignments/:id/complete', 'assignments.completeAssignment', 'Segna come completata una proposta accettata', NOTUSED, 'Mittente della proposta', REQ, 'path: id', '—', '200 Assignment; 409; ' + E401, '—', 'assignments (update)', 'RLS assignments_owner_close'],
  // Consensi
  ['Consensi WhatsApp', 'GET', '/consents/text', 'costanti in config.ts', 'Testo del consenso e mittente', NOTUSED, ALL, NONE, '—', '—', '200 {text, sender}', '—', '—', 'Il testo lo fissa il backend perché fa da prova'],
  ['Consensi WhatsApp', 'POST', '/consents', 'consents.createConsent', 'Registra un consenso a ricevere messaggi WhatsApp', 'Riquadro WhatsApp in Scopri e nella Scheda tour', ALL, OPT, '—', 'phone (formato internazionale +39…), source (1-100)', '201 {id}; 400 numero non valido', '5 al minuto per IP', 'whatsapp_consents (insert)', "Id generato dal backend; salva testo e mittente come prova"],
  ['Consensi WhatsApp', 'GET', '/consents', 'consents.listConsents', 'Elenco dei consensi', 'Gestione > WhatsApp (e dopo il login: per i non admin risponde 403 e viene ignorato)', ADM, REQ, '—', '—', '200 {consents: WhatsAppConsent[]}; ' + E401 + '; ' + E403A, '—', 'profiles, whatsapp_consents', 'RLS consents_select_admin'],
  ['Consensi WhatsApp', 'POST', '/consents/:id/revoke', 'consents.revokeConsent', 'Revoca un consenso', 'Gestione > WhatsApp; Panoramica', ADM, REQ, 'path: id', '—', '200 WhatsAppConsent; 404 non trovato o già revocato; ' + E401, '—', 'whatsapp_consents (update)', 'Controllo admin solo in RLS consents_update_admin: su AWS va messo esplicito'],
  // Admin
  ['Admin', 'GET', '/admin/overview', 'admin.getOverview', 'Numeri della piattaforma', 'Gestione > Panoramica', ADM, REQ, '—', '—', '200 {professionals, pending, suspended, rejected, tourists, tours, upcomingTours, packages, consents, requests, requestsConfirmed, visits, scans}; ' + E401 + '; ' + E403A, '—', 'profiles, tours, whatsapp_consents, RPC admin_stats', 'Totali delle richieste senza dati personali'],
  ['Admin', 'GET', '/admin/registrations', 'profiles.listRegistrations', 'Registrazioni di professionisti per stato', 'Gestione > Approvazioni; dopo il login admin (contatore delle richieste in attesa)', ADM, REQ, 'query: status (in_attesa|approvato|rifiutato|sospeso|tutte, default tutte)', '—', '200 {registrations: Profile[]}; ' + E401 + '; ' + E403A, '—', 'profiles', ''],
  ['Admin', 'POST', '/admin/registrations/:id', 'profiles.setApprovalStatus', 'Approva o rifiuta una registrazione', 'Gestione > Approvazioni', ADM, REQ, 'path: id (utente)', 'status (approvato|rifiutato)', '204; ' + E401 + '; ' + E403A, '—', 'RPC set_approval_status', ''],
  ['Admin', 'GET', '/admin/professionals', 'admin.listProfessionalsForAdmin', 'Professionisti con numero di tour', 'Gestione > Professionisti', ADM, REQ, '—', '—', '200 {professionals: [...]}; ' + E401 + '; ' + E403A, '—', 'profiles, tours', ''],
  ['Admin', 'POST', '/admin/professionals/:id', 'profiles.setApprovalStatus', 'Sospende o riattiva un professionista', 'Gestione > Professionisti', ADM, REQ, 'path: id (utente)', 'suspended (bool)', '204; ' + E401 + '; ' + E403A, '—', 'RPC set_approval_status', 'BR-009'],
  ['Admin', 'GET', '/admin/tours', 'admin.listToursForAdmin', 'Tutti i tour con autore e suo stato', 'Gestione > Tour', ADM, REQ, '—', '—', '200 {tours: AdminTour[]}; ' + E401 + '; ' + E403A, '—', 'tours, profiles', ''],
  ['Admin', 'DELETE', '/admin/tours/:id', 'admin.deleteTourAsAdmin', 'Elimina il tour di chiunque', 'Gestione > Tour', ADM, REQ, 'path: id', '—', '204; 404; ' + E401 + '; ' + E403A, '—', 'tours (delete)', 'RLS tours_delete_admin (migrazione 0007)'],
  // Sito SEO (HTML)
  ['Sito SEO', 'GET', '/robots.txt', 'routes/site.ts', 'Regole per i motori di ricerca', 'Motori di ricerca', ALL, NONE, '—', '—', '200 text/plain', '—', '—', 'Su AWS: file statico del sito Astro su S3 + CloudFront'],
  ['Sito SEO', 'GET', '/sitemap.xml', 'routes/site.ts + tours.listTours', 'Sitemap con città, categorie e tour, in it/en/es', 'Motori di ricerca', ALL, NONE, '—', '—', '200 application/xml', '—', 'tours', 'Su AWS: generata dalla build di Astro'],
  ['Sito SEO', 'GET', '/', 'routes/site.ts + tours.listTours', 'Pagina iniziale del sito: città e prossimi 12 tour (JSON-LD WebSite + ItemList)', 'Browser, motori di ricerca', ALL, NONE, 'query: lang (it|en|es)', '—', '200 HTML', '—', 'tours', 'Pagina statica Astro. ' + SEO_NOTE],
  ['Sito SEO', 'GET', '/tour/:id', 'routes/site.ts + tours.getTourWithGuide + tours.recordView', 'Pagina pubblica del tour (un JSON-LD Event per data, max 12); il pulsante Prenota porta all’app (?tour=ID). Il QR della locandina NON punta qui ma all’app', 'Browser, motori di ricerca, link condivisi', ALL, NONE, 'path: id; query: lang, src (qr = conta come scansione)', '—', '200 HTML; 404 noindex se inesistente o [TEST]; 410 noindex se il tour non ha più date (con altri tour della città)', '—', 'tours, public_profiles, RPC record_tour_view', 'Oggi conta la visita a ogni apertura da parte di persone (bot esclusi dallo user-agent). Con Astro statico: conteggio dal browser con POST /tours/:id/visit, tour passati rimossi o resi 410 alla rigenerazione. ' + SEO_NOTE],
  ['Sito SEO', 'GET', '/:city', 'routes/site.ts + tours.listTours', 'Tour di una città con le categorie presenti (JSON-LD ItemList)', 'Browser, motori di ricerca', ALL, NONE, 'path: city (slug noto, es. roma); query: lang', '—', '200 HTML; 404 se città sconosciuta', '—', 'tours', 'Pagina statica Astro. ' + SEO_NOTE],
  ['Sito SEO', 'GET', '/:city/:category', 'routes/site.ts + tours.listTours', 'Tour di una città per categoria (JSON-LD ItemList)', 'Browser, motori di ricerca', ALL, NONE, 'path: city, category (slug noti, es. roma/tour-a-piedi); query: lang', '—', '200 HTML; 404', '—', 'tours', 'Pagina statica Astro. ' + SEO_NOTE],
  ['Sito SEO', 'GET', '/img/*', 'serveStatic (nodeBE/public/img)', 'Foto delle categorie usate dalle pagine e dalle anteprime social', 'Pagine SEO', ALL, NONE, 'path: nome file', '—', '200 immagine; 404', '—', '—', 'Asset statici su S3 + CloudFront'],
].map((r, i) => [i + 1, ...r]);
const wsE = sheet('Endpoint', "Firme degli endpoint del backend al 26 novembre 2026, ricavate dal codice, per ricrearli su AWS. Autenticazione: header Authorization: Bearer <JWT di Supabase Auth>; Opzionale = senza token si usa l'utente anonimo. Turista comprende i professionisti non ancora approvati. Errori in JSON {error}. Tutti i JSON in camelCase.",
  ['N.', 'Gruppo', 'Metodo', 'URL', 'Servizio (src/services)', 'Descrizione', 'Pagine app che lo chiamano', 'Profili autorizzati', 'Autenticazione', 'Parametri (path / query)', 'Body JSON', 'Risposta ed errori', 'Limite richieste', 'Tabelle / funzioni DB', 'Note per AWS'],
  endpoints, [6, 14, 9, 26, 26, 34, 34, 32, 13, 32, 40, 40, 14, 28, 34]);
colours(wsE, `I5:I${4 + endpoints.length}`, [[NONE, 'EEF0F2'], [OPT, 'FDEFC8'], [REQ, 'D9F0DF']]);

sheet('Chiamate dirette Supabase', "Operazioni che l'app fa direttamente su Supabase, senza passare dal backend: su AWS vanno rifatte (Cognito, S3, Lambda).",
  ['Operazione', 'Chiamata Supabase', 'Pagina app', 'Profili', 'Cosa fa', 'Equivalente AWS suggerito'], [
  ['Registrazione', 'auth.signUp (options.data.role, roles)', 'Accesso / Registrazione', 'Visitatore', 'Crea utente e profilo (trigger); i professionisti nascono in attesa di approvazione', 'Cognito SignUp + trigger Post confirmation che crea il profilo'],
  ['Accesso', 'auth.signInWithPassword', 'Accesso / Registrazione', 'Visitatore', 'Restituisce il JWT usato come Bearer verso il backend', 'Cognito InitiateAuth (USER_PASSWORD_AUTH / SRP)'],
  ['Password dimenticata', 'auth.resetPasswordForEmail', 'Accesso > Password dimenticata?', 'Visitatore', 'Invia il link di reset via email', 'Cognito ForgotPassword'],
  ['Nuova password', 'auth.updateUser({password})', 'Nuova password (aperta dal link)', 'Utente dal link di reset', 'Imposta la nuova password', 'Cognito ConfirmForgotPassword'],
  ['Uscita', 'auth.signOut', 'Account', LOGGED, 'Chiude la sessione', 'Cognito GlobalSignOut / revoca token'],
  ['Foto profilo', "storage.from('avatars').upload / remove", 'Account > Modifica profilo', LOGGED, 'Carica o toglie la foto in <id utente>/; poi PATCH /me con l’indirizzo', 'S3 con URL prefirmato generato da una Lambda (solo cartella dell’utente)'],
  ['Elimina account', "rpc('delete_my_account')", 'Account > Elimina account', LOGGED + ' tranne admin', 'Cancella richieste, consensi e utente (a cascata il resto)', 'Endpoint DELETE /me su Lambda + AdminDeleteUser di Cognito'],
], [20, 34, 30, 24, 50, 46]);

const log = [
  ['04/12/2026', 'Account fuori dal menu, pulsante LOGIN', 'La voce Account non compare più nel menu (né in alto su computer né in basso su telefono). In alto a destra: il pallino per chi è collegato, il pulsante giallo LOGIN per i visitatori; entrambi aprono la pagina Account (accesso/registrazione o profilo). Dopo il login la pagina mostra il profilo, dopo il logout si chiude. Su telefono la città si stringe per far posto a LOGIN', 'Test app (132 superati, 6 aggiornati); layout senza sforamenti da 320 px'],
  ['26/11/2026', 'Firme degli endpoint per AWS', `Nuovo foglio Endpoint con i ${endpoints.length} endpoint (URL, servizio, pagine che li chiamano, profili, autenticazione, parametri, body, risposta, limiti, tabelle DB, note AWS) e foglio Chiamate dirette Supabase`, 'Confronto con le rotte in src/routes'],
  ['13/11/2026','Recupero password', 'Nel login il link Password dimenticata? apre un riquadro con l’email (già compilata se scritta): Supabase invia un link che riporta al sito già collegati, e l’app chiede subito nuova password e conferma. Messaggio di invio uguale anche per email non registrate. Dall’app Android il link apre il sito', 'Test app (132 superati, 3 nuovi sul recupero password)'],
  ['10/11/2026', 'Più contrasto nella grafica', 'Stessi colori, tinte più leggibili: testi e link oro in oro bruno (5,5:1 invece di 3,4:1), grigio dei testi secondari più scuro, bordi di card e menu più visibili, bordi dei campi a 3:1, card dei tour con bordo sottile, velo più scuro sulle foto, sottotitolo e voci della home con ombra leggera, voce selezionata della barra mobile in oro', 'Test app (129 superati, 3 nuovi sui contrasti); schermate prima/dopo di home, scheda tour e accesso'],
  ['10/11/2026', 'Schema del database aggiornato', 'schema.sql con la funzione delete_my_account (migrazione 0010); immagine dello schema rigenerata (docs/GuidaTour_Schema_DB.png e .svg) con la nota sulla cancellazione account. Tabelle e colonne invariate dal 06/11', 'npm run docs:db'],
  ['10/11/2026', 'Documento per la revisione legale', 'Doc condiviso con contesto del servizio, 14 punti da verificare (privacy, consumatori, DSA) con colonna Esito, dati mancanti e i due testi italiani completi: https://claude.ai/artifact/Ci9G2zCtPaxLWV3ujz95qC', 'Testi copiati dal codice dell’app'],
  ['10/11/2026', 'Informativa completata (art. 13 GDPR)', 'Aggiunti nelle 3 lingue: quali dati sono obbligatori e cosa succede senza, nessuna decisione automatizzata né profilazione, nessun DPO nominato. Restano titolare, email e revisione legale', 'Test app'],
  ['10/11/2026', 'Migrazione 0010 attiva', 'Elimina account funziona: provato con un account usa e getta (registrazione, preferito, cancellazione: poi login rifiutato e sessione non più valida)', 'Prova sul database reale'],
  ['10/11/2026', 'Indietro del browser tra le voci', 'Indietro (browser o telefono) chiude prima le pagine aperte e poi torna alla voce del menu precedente; la pagina Tour ritrova ricerca e filtri. Dentro una voce funzionava già', 'Test app (2 nuovi); prova cliccando sul sito'],
  ['10/11/2026', 'Foto della città giusta', 'Ogni foto ha la sua città (o nessuna): un tour mostra solo foto della sua città o neutre, mai il Colosseo a Milano; 4 foto neutre nuove (musei, sere). I cerchi delle categorie seguono la città scelta', 'Test app su tutte le città e categorie'],
  ['10/11/2026', 'Privacy e termini', 'Informativa privacy e termini d’uso in IT/EN/ES (bozza sui dati reali dell’app), nel footer e accanto ai consensi di registrazione, richiesta, carrello e WhatsApp. Account › Elimina account cancella tutti i dati (migrazione 0010, da eseguire); gli admin no', 'Test app (126 superati, 6 nuovi); schermata della pagina privacy'],
  ['10/11/2026', 'Tutte le pagine della stessa larghezza', 'Panoramica, I miei tour, Assegnazioni, Richieste, Account, Carrello, FAQ e avvisi "solo turisti" usano la larghezza standard (1240 px). Account: Profilo e Azioni affiancati su schermo largo. Accesso: fascia del titolo larga, modulo stretto e centrato. Restano strette solo scheda tour, locandina e ritaglio foto, per leggibilità', 'Test app (120 superati); schermate di Accesso e Account a 1300 px'],
  ['10/11/2026', 'Gestione larga come le altre pagine', 'La pagina Gestione era limitata a 1080 px: ora usa la larghezza standard (1240 px) come Tour e Preferiti', 'Test app (120 superati)'],
  ['10/11/2026', 'Dalla scheda si torna ai tour', 'In cima alla scheda tour c’è "Torna ai tour" (dall’elenco Tour) o "Indietro" (da home, preferiti, carrello…): si ritrova l’elenco con ricerca, filtri e scorrimento com’erano', 'Test app (120 superati, 2 nuovi: computer e telefono)'],
  ['10/11/2026', 'Controllo di tutti i pulsanti', 'Verificate le destinazioni di menu, intestazione, home, footer, carrello, account, scheda tour, I miei tour, richieste e Gestione: tutte corrette. Fix: carrello, pallino dell’account e FAQ del footer premuti di nuovo aprivano una seconda pagina uguale sopra la prima; ora riportano a quella già aperta', 'Test app (118 superati, 11 nuovi sui pulsanti)'],
  ['09/11/2026', 'Ricerca dalla home sulla voce Tour', '"Cerca tour" e i cerchi delle categorie in Scopri passano alla voce Tour del menu, con ricerca e categoria già impostate (prima si apriva una pagina sopra Scopri). Dal menu la pagina Tour si apre senza filtri; dai risultati si apre la scheda del tour', 'Test app (107 superati, 3 nuovi: computer e telefono); prova cliccando sul sito'],
  ['09/11/2026', 'Foto, date e scheda tour rinnovate', '4 foto per categoria (18 nuove da Pexels, crediti in assets/CREDITI_FOTO.txt): ogni tour ha sempre la sua e le card vicine non si ripetono. Date leggibili nella lingua scelta ("mar 26 gen · 21:00"); pallino della guida sulle card e nella scheda. Scheda tour con foto grande e titolo sopra; sul telefono barra fissa con prezzo e Prenota che porta al modulo. Cerchi delle categorie con anello oro; card che compaiono una dopo l’altra', 'Test app (104 superati, 4 nuovi); schermate a 1300 px e 375 px'],
  ['09/11/2026', 'Prezzo delle card più leggibile', 'Il prezzo sulle card dei tour torna in Inter grassetto: le cifre in Playfair si leggevano male', 'Test app'],
  ['09/11/2026', 'Grafica rifinita, stessi colori', 'Tema completato (campi di testo sabbia con bordo oro, messaggi blu notte, finestre e menu arrotondati, scala tipografica unica); rosso mattone al posto del rosso puro; card dei tour con colore per categoria, sfumatura sulla foto, effetto al passaggio del mouse e prezzo più grande; stati vuoti illustrati e segnaposto animati al posto delle rotelline; raggi e spaziature uniformi', 'Test app (100 superati), schermate del sito a 1300 e 400 px'],
  ['06/11/2026', 'Schema del database', 'Immagine dello schema del DB (tabelle, colonne, relazioni e azioni alla cancellazione) in docs/GuidaTour_Schema_DB.png e .svg; si rigenera con npm run docs:db. schema.sql allineato alle colonne aggiunte dalle migrazioni', 'Confronto con schema.sql e migrazioni 0002-0009'],
  ['06/11/2026', 'Città accanto alla lingua', 'Nelle finestre strette (sotto 1024 px) la scelta della città andava a capo sotto la barra: ora resta nella barra in alto a sinistra della lingua e si accorcia con i puntini se manca spazio', 'Test app (nessuna pagina sfora da 320 px in su); schermate del sito a 1000, 600 e 360 px'],
  ['06/11/2026', 'Fix foto profilo sul sito', 'Sul sito ogni foto risultava "non valida": la lettura usava una funzione di Flutter che sul web non esiste. Ora si legge in modo compatibile; messaggio con i formati accettati (JPG, PNG, WebP)', 'Test app; caricamento e salvataggio provati sul sito pubblicato'],
  ['06/11/2026', 'Date multiple per tour', 'Un tour ha più date (anche ogni settimana): il turista sceglie la data in scheda, carrello e richiesta, la guida la vede nelle richieste, gli avvisi contano i posti per data; pagine SEO con prossime date; locandina "Ogni martedì alle 21:00". Fix: la modifica parziale di un tour non svuota più la descrizione', 'Test app e backend online, schermate'],
  ['06/11/2026', 'SEO: pagine pubbliche', 'Il backend serve pagine HTML vere (home, /roma, /roma/visita-guidata, /tour/ID) con titolo e descrizione propri, dati strutturati, sitemap e robots; il pulsante Prenota apre l’app. L’app Flutter ha titolo vero ed è noindex', 'Test SEO e ruoli sul backend online, schermate'],
  ['05/11/2026', 'Tolto "verificato"', 'Non si parla più di tour operator verificato o non verificato: tolte l’etichetta “verificato” da Account e scheda tour e la parola dalle frasi su tour operator e pacchetti (home, modulo tour, FAQ, messaggio del backend)', 'Test app e backend'],
  ['05/11/2026', 'Approvazioni: Tutte di default', 'La scheda Approvazioni parte da Tutte, in ordine di data, con data e stato colorato su ogni registrazione; filtri In attesa, Approvate, Rifiutate. Fix: si approvano i nuovi ruoli di chi è già approvato', 'Test app e backend, schermata sul sito'],
  ['05/11/2026', 'Prenotazioni → Richieste', 'I professionisti hanno la voce Richieste; turista e visitatore non hanno più Prenotazioni: il carrello mostra Da inviare e Richieste inviate e l’icona conta anche le risposte nuove', 'Test app, schermate sul sito'],
  ['05/11/2026', 'Ruoli dal profilo, login senza cambio pagina, fix lingua', 'In Modifica profilo si scelgono più ruoli: togliere vale subito, i nuovi passano dall’admin (migrazione 0008); Account e Gestione mostrano i ruoli in attesa. Login e logout restano sulla pagina se consentita. Il menu lingua non duplica più l’intestazione', 'Test app e backend (migrazione 0008 attiva)'],
  ['05/11/2026', 'Sfondo giallo e pagine ridisegnate', 'Sfondo giallo chiaro e intestazione dorata con icona e spiegazione in tutte le pagine interne; Prenotazioni, Assegnazioni, Panoramica e I miei tour a schede bianche con stato colorato e foto', 'Test app, schermate sul sito'],
  ['05/11/2026', 'Migrazioni 0006 e 0007 attive', 'Ruoli multipli e area Gestione attivi; account di prova Guida + Accompagnatore (Marta Neri) con accesso rapido', 'Tutti i test backend superati, nessuno saltato'],
  ['05/11/2026', 'Area Gestione, Account e profilo', 'Voce Gestione per l’admin con Panoramica, Professionisti (sospendi/riattiva), Tour (elimina), Approvazioni, WhatsApp; Account e Modifica profilo ridisegnati con il giallo del tema (migrazione 0007)', 'Test app e backend (2 in attesa della 0007), schermate sul sito'],
  ['05/11/2026', 'Più ruoli per utente', 'In registrazione si scelgono uno o più profili professionali, con un’unica approvazione dell’admin; regole sommate per combinazione (migrazione 0006). Fix: Approvazioni mostrava Turista per le richieste in attesa', 'Test app e backend (5 in attesa della 0006)'],
  ['05/11/2026', 'Excel: colonna approvazione', 'Nel foglio Ruoli la colonna "Approvazione admin": la richiedono guida, accompagnatore e tour operator', '—'],
  ['05/11/2026', 'Non approvati = turisti', 'Professionisti in attesa o rifiutati usano l’app come turisti con avviso in Account; pacchetti per ogni tour operator approvato; tolto l’accesso rapido T.O. non verificato', 'Test app e backend'],
  ['05/11/2026', 'Footer più basso, home senza guide', 'Footer su una fascia (marchio, avvertenza accanto, link utili a destra), circa 60 px in meno; tolta dalla home la lista delle guide', 'Test app, prova sul sito'],
  ['05/11/2026', 'Fix intestazione doppia', 'Dopo il login o il logout la home mostrava due intestazioni', 'Test app (riproduce il bug)'],
  ['05/11/2026', 'Copertina più bassa', 'Sottotitolo su una riga su schermo largo, spazi ridotti, foto tagliata dal cielo e non dal fondo (40 px in meno a 1920 e 1280)', 'Test app, prova sul sito'],
  ['05/11/2026', 'Intestazione e footer ovunque', 'Pagine interne con intestazione e footer, niente freccia: logo e marchio del footer portano a Scopri; footer solo con FAQ; nuova pagina FAQ', 'Test app, prova sul sito'],
  ['05/11/2026', 'Locandina PDF', 'Scarica e stampa la locandina A4 con QR, dati del tour e organizzatore', 'Test app'],
  ['02/11/2026', 'Account dal pallino', 'Chi è collegato apre Account dal pallino; il menu non lo mostra più', 'Test app'],
  ['02/11/2026', 'Foto profilo', 'Pallino con foto o iniziali; caricamento con ritaglio (migrazione 0005)', 'Test app e backend'],
  ['02/11/2026', 'Accessi rapidi tour operator', 'Tour operator verificato e non verificato', 'Test backend'],
  ['02/11/2026', 'QR funzionanti', 'Link al sito con apertura diretta del tour e conteggio scansioni', 'Test app, prova sul sito'],
  ['02/11/2026', 'Test per ruolo', 'Suite Flutter e backend per tutti i ruoli', '—'],
  ['02/11/2026', 'Accompagnatore', 'Accesso rapido, regole del BRD §13.4, avvisi in form e scheda', 'Test backend'],
  ['02/11/2026', 'Approvazione registrazioni', 'Migrazione 0004 attiva, approvazione da admin', 'Prova sul backend'],
];
sheet('Registro', 'Attività completate, la più recente in alto. Si aggiorna insieme al resto del file.',
  ['Data', 'Attività', 'Cosa cambia', 'Verifica'], log, [12, 30, 72, 24]);

wb.xlsx.writeFile(OUT).then(async () => {
  const chk = new ExcelJS.Workbook();
  await chk.xlsx.readFile(OUT);
  chk.eachSheet((w) => console.log(w.name, w.rowCount, w.columnCount));
  console.log('test', chk.getWorksheet('Test').getCell(lt + 1, 3).value);
  console.log('todo', chk.getWorksheet('Da sviluppare').getCell(ld + 2, 4).value);
});
