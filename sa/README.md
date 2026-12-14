# Stage Assemble met klassen, profielen en chat

## Starten
Je hebt alleen Node.js 18 of nieuwer nodig (geen `npm install`).

    node server.js

Open daarna http://localhost:3000
Bij de allereerste start (nog geen docentaccount) toont de terminal het tijdelijke wachtwoord van `admin`.
Zelf kiezen: `ADMIN_PASSWORD=iets-sterks node server.js` (Windows: eerst `set ADMIN_PASSWORD=...`).
Stoppen: Ctrl+C. Start altijd vanuit deze map, anders gebruik je een andere (lege) `data`-map.

## Mappenstructuur
    server.js              startpunt
    server/                de server, per onderwerp
      app.js               server starten en verzoeken verdelen
      config.js store.js   instellingen, opslag en logboek
      http.js router.js    HTTP-hulpjes en routes
      auth.js users.js     wachtwoorden, sessies, accounts
      profiles.js files.js profielen, bestanden (foto's, cv)
      routes/              auth, data, admin (accounts/klassen/logboek), profile, chat, files
    public/                wat de browser ziet
      index.html           leerlingdashboard      js/dashboard/
      profile.html         profiel, cv delen      js/profile/
      chat.html            chat                   js/chat/
      admin.html           docentenpaneel         js/admin/
      login.html           inloggen               js/login/
      js/shared/           gedeeld: account.js, nav.js
      css/style.css
    data/                  wordt aangemaakt: db.json, chat.json, logbook.jsonl, uploads/

## Wat kan wie
Leerling: inloggen, sollicitaties en spel bijhouden, interesses kiezen (bij de eerste keer),
profiel met avatar/notitie/interesses/links/foto's (privé of openbaar), chatten, cv uploaden
en delen met zelfgekozen mensen.
Docent: accounts en klassen beheren, leerlingen in een klas zetten, per leerling sollicitaties
en status bekijken (alleen lezen), logboek doorzoeken en exporteren, docentenchat, chatten met
leerlingen en docenten.

## Handig voor docenten
- Elke naam (accounts, klassen, logboek, chat, cv-lijst) is klikbaar en opent het profiel van die persoon, met klas, laatste login en sollicitatie-overzicht.
- In het docentenpaneel staan knoppen met al je klassen; klik op een klas om te zien wie erin zit.
- Linksboven kun je wisselen tussen de stijl Marvel en Normaal (rustig). Leerlingen kiezen hun thema op hun dashboard; Normaal is er altijd.

## Docenten en thema's
- Docenten kunnen andere docenten aanmaken (Nieuw account → rol Docent) of een bestaand account promoveren/terugzetten met de knop in de accountlijst.
- Tabblad Instellingen: per thema naam, kleuren, vanaf welk level en aan/uit aanpassen, het standaardthema voor iedereen kiezen, en de gegevens van de school invullen.
- Leerlingen verdienen thema's, avatars en kleuren met levels (10 levels). De beloningen staan in `public/js/shared/gameconfig.json`.

## Blokkeren
Iedereen kan iemand blokkeren (in de chat of op het profiel) en weer deblokkeren (tabblad Geblokkeerd). Een geblokkeerde persoon kan niet meer chatten met jou, en jij niet met hem of haar. Docenten zien in het logboek dát er geblokkeerd is, niet waarom.

## Wetgeving (AVG) - wat is ingebouwd en wat moet de school doen
Ingebouwd: privacyverklaring en gebruiksregels (met invulvelden voor de school), akkoord bij eerste login (opnieuw vragen kan), eigen gegevens downloaden, account verwijderen, automatische bewaartermijnen (logboek en chat, instelbaar), geen externe lettertypen/trackers, alleen één noodzakelijke cookie, privé profielen, privéberichten alleen voor de deelnemers.
De school moet zelf: de gegevens invullen (Instellingen), de teksten laten controleren door de FG/privacyverantwoordelijke, de grondslag bepalen (en toestemming van ouders bij leerlingen onder 16 als dat nodig is), een verwerkersovereenkomst sluiten met de hostingpartij, HTTPS gebruiken, en zo nodig een toegankelijkheidsverklaring publiceren. Deze software kan niet garanderen dat aan alle wetten wordt voldaan.
Lettertypen: Bangers en Barlow worden niet meer van Google geladen. Staan ze op de computer, dan worden ze gebruikt; anders Impact/Segoe UI. Wil je ze zelf hosten, zet de bestanden in `public/fonts/` en voeg `@font-face` toe in `css/style.css`.

## Privacy-keuzes (bewust zo gebouwd)
- Profiel: standaard privé. Privé = alleen de eigenaar en docenten. Openbaar = alle ingelogde gebruikers.
- Privéberichten (en hun foto's) zijn alleen leesbaar voor de twee deelnemers, ook niet voor docenten.
  Berichten worden niet in het logboek gezet. Wil je als school toezicht, dan moet dat bewust worden toegevoegd.
- Cv: docenten zien een cv alleen als de leerling het met ze deelt.
- Het logboek bevat inloggen, wijzigingen aan sollicitaties, profiel/cv/klas-acties en docentacties, nooit wachtwoorden of chatinhoud.
- Profielfoto: zichtbaar voor wie het profiel mag zien (privé = jij en docenten); anderen zien je avatar.
- Foto's worden in de browser verkleind (dat haalt ook locatiegegevens uit de foto). Alleen jpg/png/webp/gif; cv alleen pdf.

## Instellingen (omgevingsvariabelen)
PORT, HOST, DATA_DIR, ADMIN_PASSWORD, COOKIE_SECURE=1 (achter HTTPS), TRUST_PROXY=1 (achter eigen proxy).

## Back-up
Kopieer de map `data/` regelmatig. Gebruik buiten je eigen laptop HTTPS.

## Alles unlocked
In `public/js/dashboard/game.js`: `const UNLOCK_ALL=false;` (standaard). Leerlingen verdienen XP, levels, badges en thema's zelf.
Zet op `true` om alles vrij te spelen (testen); dat zet de XP op het hoogste level. Gaat het weer naar `false`, dan wordt de spelvoortgang bij het volgende inloggen teruggezet naar wat de leerling echt verdiend heeft.
