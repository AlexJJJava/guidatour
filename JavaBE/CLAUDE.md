# CLAUDE.md — backend Java GuidaTour (Spring Boot)

Istruzioni per Claude Code quando lavora in `JavaBE/`. Il contesto del prodotto è in `README.md` di questa cartella;
il backend attuale in produzione è `nodeBE/` (vedi `nodeBE/CLAUDE.md`), che questo progetto sostituirà.
Lingua di lavoro: **inglese** (commenti di dominio, nomi dei test, documentazione, messaggi all'utente).
ad eccezione della documentazione che deve essere in italiano

## Priorità non negoziabili
1. **Sicurezza**
   - Tutto chiuso di default: ogni nuovo endpoint è protetto, salvo dichiararlo pubblico in `config/SecurityConfig`.
   - Ogni permesso si verifica nel backend, compresa la **proprietà del dato** (chi chiede può vedere/modificare quella risorsa?).
   - Nessun segreto nel repo: password, chiavi e URL di database solo da variabili d'ambiente o secret manager.
   - Errori senza dettagli interni (stacktrace e messaggi già disattivati in `application.yml`).
   - Validare ogni input (`jakarta.validation`) e non costruire mai SQL concatenando stringhe.
   - GDPR: dati personali minimi, consensi tracciati, niente dati personali nei log.
2. **SEO**: le pagine pubbliche (modulo `publicsite`) sono HTML lato server, con URL leggibili e stabili, title/meta per pagina,
   `sitemap.xml`, `robots.txt`, JSON-LD schema.org e redirect 301 quando cambia uno slug. Lo slug non è mai una chiave.
3. **Predisposizione a microservizi**: un solo WAR oggi, ma ogni modulo deve poter diventare un servizio.

## Stack
- Spring Boot **4.2.0** (starter modulari di Boot 4: `spring-boot-starter-webmvc`, `-security`, `-security-oauth2-resource-server`,
  `-validation`, `-actuator`, `-jdbc`; test con `spring-boot-starter-webmvc-test` e `-security-test`).
- Java **25**, Maven **multi-modulo**: un jar per modulo, `guidatour-app` produce il **WAR** (`GuidaTourApplication` estende `SpringBootServletInitializer`).
- **MySQL 8** con accesso tramite `JdbcClient` (SQL esplicito, niente JPA per ora), migrazioni **Flyway** per modulo (`ModuleMigrations` in `guidatour-common`).
- Test su **H2 in modalità MySQL** (profilo `test`): le migrazioni devono funzionare su entrambi (niente `ENGINE`/`CHARSET`, booleani come `BOOLEAN`).
- MockMvc nei test: `org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc` (pacchetto di Boot 4, non quello di Boot 3).

## Comandi
```bash
mvn verify                                          # tutti i moduli + test + guidatour-app/target/guidatour-app-*.war
java -jar guidatour-app/target/guidatour-app-0.0.1-SNAPSHOT.war --spring.profiles.active=dev
curl http://localhost:8080/actuator/health          # {"status":"UP"}
```
Maven non è nel PATH del PC dell'owner: usare `C:\Users\Michele\.m2\wrapper\dists\apache-maven-3.9.11-bin\...\bin\mvn.cmd`
con `JAVA_HOME=C:\Program Files\Java\jdk-25.0.5.1`. Variabili d'ambiente: tabella in `README.md`.

## Struttura e regole di codice
- Un modulo Maven per modulo funzionale (`guidatour-users`, `guidatour-auth`, `guidatour-tours`, …), package `it.guidatour.<modulo>`.
  Ognuno ha un `package-info.java` che ne descrive lo scopo: tenerlo aggiornato.
- In ogni modulo: package **`api`** (interfacce e DTO usati dagli altri moduli) e **`internal`** (tutto il resto, privato).
  `ArchitectureTest` fa fallire la build se un modulo usa l'`internal` di un altro o se si crea un ciclo.
- Dentro un modulo: controller (HTTP) → service (regole di dominio) → repository (dati). Le regole stanno nel service, non nel controller.
- Dipendenze tra moduli in **una sola direzione** (identità ← offerta ← domanda/collaborazione); niente cicli.
- **Ogni modulo ha il suo schema** (`gt_<modulo>`) dichiarato con un bean `ModuleSchema` e migrazioni in
  `src/main/resources/db/migration/gt_<modulo>/`. Tra moduli si salva solo l'ID, **nessuna FK tra schemi**.
- **Niente JOIN tra schemi** nel codice: composizione tramite `api` (in blocco, su una pagina di risultati), copia del dato alla scrittura,
  oppure query in sola lettura marcata `@CrossModuleQuery` (report admin, filtri su grandi volumi). Mai `findAll` e filtri in Java.
- Eventi di dominio tramite tabella **outbox** (ponte futuro verso Kafka o SNS/SQS); analytics e audit con riferimenti logici.
- API JSON per l'app Flutter: stessi contratti di `nodeBE` (campi camelCase, stati e ruoli in minuscolo italiano) finché la migrazione non è completa.
- DTO separati dalle tabelle; errori come `ProblemDetail`.
- Modifiche al database solo con nuove migrazioni Flyway versionate; mai modificare una migrazione già applicata, mai modifiche manuali.

## Autenticazione
- Il backend emette i token (modulo `auth`): access token JWT RS256 da 15 minuti con `sub` = id utente e `roles` = ruoli **approvati**;
  refresh token opaco ruotato a ogni uso, salvato come hash, con revoca della catena se viene riusato.
- Nel codice i ruoli sono authority `ROLE_<codice>`: `hasRole("guida")`, `hasRole("admin")`. L'id utente è `principal.getName()`.
- Mai dati personali nei token; mai segreti o chiavi nel repo: chiavi PEM da file indicati da variabili d'ambiente.
- Dettagli e cose ancora da fare (rate limit, verifica email, reset password): sezione Autenticazione di `README.md`.

## Regole di dominio da far rispettare (con test)
- **Guida (GUIDE)**: pubblica solo visite svolte da sé, **non** pacchetti completi (visita + cena/transfer/hotel).
- **Accompagnatore**: niente visite specialistiche a musei, monumenti o siti archeologici; mai presentato come guida abilitata.
- **Tour operator**: pacchetti completi solo se verificato.
- I professionisti pubblicano solo dopo **approvazione admin** (in attesa → approvato / rifiutato / sospeso).
- Cessione di un tour: il destinatario accetta o rifiuta, **non può riassegnarlo**.
- MVP: la piattaforma promuove e raccoglie richieste, **non vende e non incassa**.
- QR code sempre tramite link tracciato stabile (`/q/{code}`).

## Test
- Ogni regola di sicurezza ha un test in `SecurityTest` (o in un test del modulo): endpoint pubblici, 401 senza autenticazione,
  403 per ruolo sbagliato, accesso negato ai dati di altri utenti, header di sicurezza.
- Ogni regola di dominio sopra ha almeno un test sul service.
- `mvn verify` deve passare prima di proporre un commit.

## Decisioni prese (1/12/2026)
- Autenticazione: **token emessi dal nostro backend** (non Supabase Auth, non Cognito).
- Database: **MySQL 8**, uno schema per modulo. Il modello completo è in `docs/data-model/mysql/` della documentazione di progetto.
- Migrazioni: **Flyway**, una storia per schema.
- **A tendere Supabase sarà abbandonato** (Auth, Storage, database, RLS, funzioni RPC): il backend Java deve coprire tutto ciò che fa oggi.
  Fino al passaggio, Flutter e Supabase restano intatti (vedi "Come lavorare").

## Cosa fa oggi Supabase e chi lo sostituirà
| Oggi su Supabase | Sostituto |
| --- | --- |
| Auth (registrazione, login, password dimenticata) | modulo `auth` (fatto: registrazione, login, refresh; da fare: reset password via email, verifica email) |
| Policy RLS (chi vede e modifica cosa) | controlli nei service Java + test di proprietà del dato |
| Trigger `handle_new_user`, RPC `request_roles`, `set_approval_status`, `admin_stats`, `record_tour_view`, `delete_my_account` | endpoint e service Java nei moduli `users`, `admin`, `tours` |
| Storage bucket `avatars` | upload tramite backend, file su S3 (in locale su disco) |
| Database Postgres | MySQL 8, uno schema per modulo; dati migrati con uno script una tantum |

Gli hash delle password di Supabase Auth (bcrypt) si possono migrare così come sono, con prefisso `{bcrypt}`:
gli utenti mantengono la loro password e al primo login l'hash viene convertito in Argon2.

## Decisioni aperte (chiedere, non assumere)
- Quando e come fare il passaggio da Supabase/nodeBE al backend Java (tutto insieme o per gruppi di funzioni).
- Dove conservare il refresh token nell'app Flutter web (oggi nel body; alternativa: cookie httpOnly con protezione CSRF).

## Come lavorare
- **Flutter e Supabase non vanno toccati, per ora** (richiesta dell'owner, 1/12/2026): niente modifiche a `flutter/`, `nodeBE/`,
  allo schema o ai dati Supabase. Il backend Java cresce in parallelo, con il suo MySQL, e non si collega a Supabase.
  Gli endpoint Java si provano con i test e con chiamate HTTP; per provarli dall'app basta avviarla in locale con
  `--dart-define=BACKEND_URL=http://localhost:8080/api`, senza cambiare il codice.
- Commit e push solo su richiesta esplicita. Un push su `main` che tocca `flutter/**` o `nodeBE/**` fa partire i deploy
  automatici di produzione: le modifiche di questo progetto restano dentro `JavaBE/`.
- Non aggiungere dipendenze senza motivarle; preferire gli starter Spring Boot alle librerie esterne.
- Aggiorna `README.md` di questa cartella quando cambiano moduli, comandi o lo stato della sicurezza.
