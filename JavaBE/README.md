# GuidaTour – backend Java (Spring Boot)

Backend di GuidaTour: **Spring Boot 4.2.0**, **Spring Security**, Java **25**, Maven, **MySQL 8**, Flyway.

**Fase 1, monolite modulare**: ogni modulo funzionale è un modulo Maven che produce un **jar libreria**,
e `guidatour-app` li mette tutti in **un solo WAR**. Il WAR si avvia da solo con `java -jar` oppure si installa su un Tomcat esterno.
**Fase 2**: un modulo diventa un microservizio aggiungendo un'applicazione con il suo `main` che contiene solo quel jar.

## Moduli

| Modulo Maven | Package | Schema DB | Contenuto |
| --- | --- | --- | --- |
| `guidatour-common` | `it.guidatour.common` | – | migrazioni per modulo, `@CrossModuleQuery`. Nessuna regola di business |
| `guidatour-users` | `it.guidatour.users` | `gt_users` | account, tipologica ruoli, ruoli approvati per ruolo, `GET /api/me` |
| `guidatour-auth` | `it.guidatour.auth` | `gt_auth` | credenziali, token JWT, refresh token, blocco dopo tentativi errati |
| `guidatour-tours` | `it.guidatour.tours` | (da fare) | tour, date, servizi accessori, slug e redirect 301 |
| `guidatour-bookings` | `it.guidatour.bookings` | (da fare) | preferiti, carrello, richieste di prenotazione |
| `guidatour-assignments` | `it.guidatour.assignments` | (da fare) | cessione di un tour tra professionisti |
| `guidatour-notifications` | `it.guidatour.notifications` | (da fare) | avvisi nell'app, consensi WhatsApp |
| `guidatour-publicsite` | `it.guidatour.publicsite` | (da fare) | pagine pubbliche per la SEO |
| `guidatour-admin` | `it.guidatour.admin` | (da fare) | approvazioni e statistiche |
| `guidatour-app` | `it.guidatour`, `it.guidatour.config` | – | avvio, `SecurityConfig`, configurazione: produce il WAR |

### Regole tra moduli
- Ogni modulo espone solo il package `api` (interfacce e DTO); il package `internal` è privato.
  Lo verifica `ArchitectureTest` (ArchUnit): la build fallisce se un modulo usa l'`internal` di un altro o se nasce un ciclo.
- Ogni modulo ha il **suo schema** (su MySQL uno schema è un database) e le sue migrazioni Flyway in
  `src/main/resources/db/migration/<schema>/`, con una propria tabella `flyway_schema_history`: le versioni `V1`, `V2`… sono per modulo.
- Tra moduli si salva solo l'**ID** (per esempio `gt_auth.credentials.id_user`), **senza FK** tra schemi.
- Niente JOIN tra schemi nel codice. Eccezioni solo in lettura, marcate con `@CrossModuleQuery` (vedi la documentazione di architettura).

## Autenticazione (JWT)

Il backend emette i propri token.

| Endpoint | Accesso | Cosa fa |
| --- | --- | --- |
| `POST /api/auth/register` | pubblico | `{email, password}` → `201 {id, email}`. Password da 12 a 128 caratteri. Email già usata → `409` |
| `POST /api/auth/login` | pubblico | `{email, password}` → `200 {accessToken, tokenType, expiresIn, refreshToken}` |
| `POST /api/auth/refresh` | pubblico | `{refreshToken}` → nuova coppia di token; il refresh token usato viene revocato |
| `POST /api/auth/logout` | pubblico | `{refreshToken}` → `204`, revoca la catena di refresh token di quel login |
| `GET /.well-known/jwks.json` | pubblico | chiave pubblica per verificare i token (per il gateway della fase 2) |
| `GET /api/me` | token | `{id, email, roles}` dell'utente autenticato |

- **Access token**: JWT firmato **RS256**, dura **15 minuti**, si manda nell'header `Authorization: Bearer <token>`.
  Contiene `sub` (id utente), `roles` (solo ruoli **approvati**: `guida`, `tourOperator`, `accompagnatore`, `admin`), `iss`, `aud`, `exp`, `jti`.
  **Non contiene l'email** né altri dati personali. Il backend verifica firma, scadenza, `iss` e `aud`.
  Nel codice i ruoli diventano `ROLE_<codice>`: `hasRole("guida")`.
- **Refresh token**: stringa casuale opaca a 256 bit, dura **30 giorni**, nel database se ne salva solo l'hash SHA-256.
  A ogni uso viene **ruotato**. Se un refresh token già usato viene ripresentato (furto o replay), si revoca tutta la catena
  e bisogna rifare il login.
- **Password**: hash **Argon2id** con prefisso dell'algoritmo (`{argon2}…`), aggiornabile in futuro senza reset.
- **Blocco**: dopo **5** password errate consecutive l'account è bloccato per **15 minuti**.
  Login con email inesistente, password errata o account bloccato ricevono **la stessa risposta 401**, così non si scopre quali email esistono.
- I ruoli vengono riletti dal database a ogni login e refresh: un'approvazione o una sospensione vale al più tardi entro 15 minuti.

### Chiavi di firma
In produzione servono due file PEM, **mai nel repository**: per esempio da AWS Secrets Manager o SSM Parameter Store, montati come file.

```bash
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out jwt-private.pem   # PKCS#8
openssl pkey -in jwt-private.pem -pubout -out jwt-public.pem
```
Poi `GUIDATOUR_JWT_PRIVATE_KEY_LOCATION=file:/percorso/jwt-private.pem` e `GUIDATOUR_JWT_PUBLIC_KEY_LOCATION=file:/percorso/jwt-public.pem`.
Senza chiavi l'applicazione **non parte**, salvo nel profilo `dev`, dove genera una coppia temporanea a ogni avvio (i token si perdono al riavvio).

### Ancora da fare
- Limite di richieste per IP su login e registrazione (in AWS: WAF o API Gateway davanti all'applicazione).
- Verifica dell'email e reset della password. Con la verifica dell'email, `register` risponderà `202` anche se l'email esiste già.
- Pulizia periodica dei refresh token scaduti.
- Rotazione delle chiavi di firma (il `kid` è già nei token e nel JWKS).

## Database
MySQL 8. L'URL **non indica un database**, perché ogni modulo lavora nel suo schema. All'avvio Flyway crea gli schemi e applica le migrazioni
(si disattiva con `GUIDATOUR_DB_MIGRATE=false`). Utente MySQL di sviluppo, con permessi solo sugli schemi dell'applicazione:

```sql
CREATE USER 'guidatour'@'localhost' IDENTIFIED BY '<password scelta da te>';
GRANT ALL PRIVILEGES ON gt_users.* TO 'guidatour'@'localhost';
GRANT ALL PRIVILEGES ON gt_auth.* TO 'guidatour'@'localhost';
```
Per ogni nuovo modulo con uno schema si aggiunge la sua `GRANT`.

## Variabili d'ambiente

| Variabile | Obbligatoria | Esempio |
| --- | --- | --- |
| `GUIDATOUR_DB_URL` | sì (nel profilo `dev` ha un default) | `jdbc:mysql://localhost:3306/?connectionTimeZone=UTC&forceConnectionTimeZoneToSession=true` |
| `GUIDATOUR_DB_USERNAME`, `GUIDATOUR_DB_PASSWORD` | sì | utente MySQL dell'applicazione |
| `GUIDATOUR_JWT_PRIVATE_KEY_LOCATION`, `GUIDATOUR_JWT_PUBLIC_KEY_LOCATION` | sì, salvo nel profilo `dev` | `file:/run/secrets/jwt-private.pem` |
| `GUIDATOUR_JWT_ISSUER` | no | `guidatour-backend` |
| `GUIDATOUR_CORS_ALLOWED_ORIGINS` | no | `http://localhost:5000` |
| `GUIDATOUR_DB_MIGRATE` | no | `true` |

## Sicurezza (riepilogo)
- Tutto è **chiuso di default**: le richieste senza token valido ricevono `401` con header `WWW-Authenticate: Bearer`.
- Pubblici: `/actuator/health`, `/actuator/info`, `/.well-known/jwks.json`, i `POST` di `/api/auth/*` e le `GET` su `/api/public/**`.
- API senza stato: nessuna sessione, nessun cookie, CSRF disattivato, niente login con form o HTTP Basic.
- Header di sicurezza: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Content-Security-Policy`, `Cache-Control: no-store`.
- Errori in formato Problem Details (RFC 9457), senza messaggi interni né stacktrace.

## Comandi
```bash
mvn verify                                    # compila tutti i moduli, esegue i test (H2 in modalità MySQL), crea il WAR
java -jar guidatour-app/target/guidatour-app-0.0.1-SNAPSHOT.war --spring.profiles.active=dev
curl http://localhost:8080/actuator/health    # {"status":"UP"}
```
I test non hanno bisogno di MySQL né di Docker: usano H2 in memoria con le stesse migrazioni.

## Eclipse / STS
Il progetto ora è **multi-modulo**:
1. Se c'era il vecchio progetto `guidatour-backend`, **cancellalo dal workspace** senza cancellare i file da disco
   (Delete, senza spuntare "Delete project contents on disk").
2. File › Import › Maven › Existing Maven Projects › cartella `JavaBE`: seleziona il parent e **tutti i moduli**.
3. Avvio: in `guidatour-app` tasto destro su `GuidaTourApplication` › Run As › Spring Boot App.
   Nella Run Configuration imposta il profilo `dev` e le variabili `GUIDATOUR_DB_USERNAME` e `GUIDATOUR_DB_PASSWORD`.

Il JDK dei progetti deve essere il 25.
