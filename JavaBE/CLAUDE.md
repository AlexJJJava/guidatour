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
- Spring Boot **4.2.0** (starter modulari di Boot 4: `spring-boot-starter-webmvc`, `-security`, `-validation`, `-actuator`;
  test con `spring-boot-starter-webmvc-test` e `-security-test`).
- Java **25**, Maven, packaging **WAR** (`GuidaTourApplication` estende `SpringBootServletInitializer`).
- MockMvc nei test: `org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc` (pacchetto di Boot 4, non quello di Boot 3).

## Comandi
```bash
mvn verify                                          # compila, test, crea target/guidatour-backend-*.war
java -jar target/guidatour-backend-0.0.1-SNAPSHOT.war
curl http://localhost:8080/actuator/health          # {"status":"UP"}
```
Variabili d'ambiente: `GUIDATOUR_CORS_ALLOWED_ORIGINS` (origini dell'app Flutter web, separate da virgola; vuota = nessuna).

## Struttura e regole di codice
- Un package per modulo sotto `it.guidatour`: `config`, `auth`, `users`, `tours`, `bookings`, `assignments`,
  `notifications`, `publicsite`, `admin`. Ognuno ha un `package-info.java` che ne descrive lo scopo: tenerlo aggiornato.
- Dentro un modulo: controller (HTTP) → service (regole di dominio) → repository (dati). Le regole stanno nel service, non nel controller.
- Dipendenze tra moduli in **una sola direzione** (identità ← offerta ← domanda/collaborazione); niente cicli.
  Un modulo non legge le tabelle di un altro: passa dal suo service o da un evento.
- Eventi di dominio tramite tabella **outbox** (ponte futuro verso Kafka); analytics e audit con riferimenti logici, senza FK tra moduli.
- API JSON per l'app Flutter: stessi contratti di `nodeBE` (campi camelCase, stati e ruoli in minuscolo italiano) finché la migrazione non è completa.
- DTO separati dalle entità; niente entità JPA esposte direttamente nelle risposte.
- Modifiche al database solo con migrazioni versionate (Flyway o Liquibase, da scegliere quando si collega il DB). Mai modifiche manuali.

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

## Decisioni aperte (chiedere, non assumere)
- **Autenticazione**: account propri con Spring Security oppure resource server che valida i JWT di Supabase Auth / Cognito.
  Finché non è decisa, `SecurityConfig` non ha utenti e le risorse protette rispondono 401.
- **Database**: MySQL 8 o Postgres. Il modello è in `docs/data-model/` della documentazione di progetto.
- Libreria di migrazioni (Flyway / Liquibase).

## Come lavorare
- Commit e push solo su richiesta esplicita. Un push su `main` che tocca `flutter/**` o `nodeBE/**` fa partire i deploy
  automatici di produzione: le modifiche di questo progetto restano dentro `JavaBE/`.
- Non aggiungere dipendenze senza motivarle; preferire gli starter Spring Boot alle librerie esterne.
- Aggiorna `README.md` di questa cartella quando cambiano moduli, comandi o lo stato della sicurezza.
