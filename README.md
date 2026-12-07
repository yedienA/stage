# stage
# Stage Assemble met docenten en leerlingen

## Starten
Starten

Pak de zip uit en draai node server.js.
Open http://localhost:3000.
Bij de eerste start maakt de server een docentaccount admin met een willekeurig wachtwoord (zie de terminal). Je moet dat bij de eerste login wijzigen.

Je hebt alleen Node.js 18 of nieuwer nodig (geen `npm install`).

    node server.js

Open daarna http://localhost:3000

Bij de eerste start maakt de server een docentaccount `admin` met een willekeurig wachtwoord
(zie de terminal). Je moet dat bij de eerste login wijzigen.
Zelf een startwachtwoord kiezen: `ADMIN_PASSWORD=iets-sterks node server.js`

## Wat kan wat
Leerling (rol "Leerling"): inloggen, eigen sollicitaties en spel bijhouden, wachtwoord wijzigen.
Docent (rol "Docent/admin"): alles van de leerlingen *bekijken* (alleen lezen), accounts aanmaken
(los of een hele klas tegelijk), wachtwoord resetten, uitschakelen, verwijderen, en het logboek
doorzoeken en exporteren.

## Logboek
Wordt automatisch bijgehouden: inloggen, mislukte logins, uitloggen, wachtwoordwijzigingen,
sollicitaties toevoegen/wijzigen/verwijderen, statuswijzigingen, checklist, exports,
en alle acties van docenten (ook wanneer een docent de gegevens van een leerling bekijkt).
Wachtwoorden komen nooit in het logboek. Er worden maximaal 100.000 regels bewaard.

## Instellingen (omgevingsvariabelen)
- PORT (standaard 3000), HOST (standaard 0.0.0.0)
- DATA_DIR: map voor de gegevens (standaard ./data)
- ADMIN_PASSWORD: startwachtwoord van het eerste docentaccount
- COOKIE_SECURE=1: forceer Secure-cookies (zet dit aan achter HTTPS)
- TRUST_PROXY=1: gebruik X-Forwarded-For voor het IP-adres (alleen achter een eigen proxy)

## Back-up
Alles staat in de map `data/` (`db.json` en `logbook.jsonl`). Kopieer die map regelmatig.

## Beveiliging in het kort
Wachtwoorden worden met scrypt gehasht, sessies lopen via een HttpOnly-cookie (8 uur),
na 5 mislukte pogingen volgt 15 minuten wachttijd, tijdelijke wachtwoorden moeten bij de
eerste login worden vervangen. Gebruik voor echt gebruik HTTPS (bijv. via een reverse proxy
of een hostingdienst), anders reizen wachtwoorden onversleuteld over het netwerk.

## Privacy
Je legt gegevens en gedrag van leerlingen vast. Vertel leerlingen dat docenten hun
sollicitaties en het logboek kunnen zien (dat staat ook op de loginpagina) en check de
regels van je school (AVG, bewaartermijn) voordat je het breed inzet.

## Alles unlocked
In `public/js/game.js` staat `const UNLOCK_ALL=true;`. Daardoor start iedereen op level 7 met alle
badges. Zet op `false` als leerlingen XP en levels zelf moeten verdienen (de XP in het
docentenpaneel zegt dan weer iets).
