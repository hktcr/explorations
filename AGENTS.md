# Instruktioner för publicering

Detta repo är den kanoniska källan för `https://hktcr.github.io/explorations/`.

Före publicering ska den gemensamma rutinen i `hktcr/gaia-tools/PUBLICERINGSRUTIN.md` läsas och följas. Den anslutna GitHub-appen är primär skrivväg när den har skrivrätt. Saknad `gh` är inte ett hinder i det läget.

Kör alltid följande före publicering:

```sh
node scripts/inject-reader-settings.cjs
python3 scripts/build_search_index.py
node scripts/validate-network.cjs
node --test
```

Alla essäer som länkas från `index.html` ska ladda exakt en version av det gemensamma
läsarlagret i `reader-settings.css` och `reader-settings.js`. Lägg inte till nya lokala
varianter av sökning, teckenstorlek, typsnitt, radbredd, tema, utskrift, läsprogression
eller ljudspelare. Kör injiceringsskriptet efter att en essä har lagts till eller ändrats.
Kommentarer och reflektioner hanteras fortsatt separat av `engagement/` och får inte
tas bort eller ersättas av läsarlagret.

Publicera hela releasen som en enda atomisk commit mot en verifierat oförändrad `main`. Använd aldrig `force`. Kontrollera därefter den verkliga Pages-adressen. En lokal commit eller en uppdaterad `main` får inte kallas verifierad publicering innan den publika sidan har lästs tillbaka och kärnfunktionerna har provats.

Portalens titellista använder verifierade Pages-tider. Den ordinarie indexbyggaren registrerar nya publicerade titlar från formatens kataloger. Markera en avsiktlig sakrevision med `python3 scripts/portal_latest.py --updated SECTION PUBLIC_PATH` före släppet. Använd sedan `python3 scripts/portal_publication_receipt.py COMMIT` i det ordinarie kvittosteget för att verifiera samtliga nya händelser i släppet och publicera den genererade tidsprojektionen enligt samma rutin. En teknisk malländring är ingen sakrevision.

## Bildstil för nya redaktionella illustrationer

Använd [grävlingsbilden i Vinterkrysset 70V](https://hktcr.github.io/gaia-play/vinterkryss-soderasen/assets/r44/70v.webp)
som styrande visuell stilreferens: naturtrogen, detaljrik nordisk
naturillustration i gouache, med tydlig målerisk textur, mjuka
ljusövergångar, anatomiskt trovärdiga former och djup i naturmiljön.
Den äldre platta strömstarereferensen i STIL.md gäller inte för
Explorations. Öppna själva 70V-referensbilden före generering och
jämför varje färdig illustration sida vid sida i full storlek.
Undvik platt vektorgrafik, fotorealism och syntetisk 3D-glans;
revidera eller håll inne en illustration som inte uppfyller bildstilen.
Låt organismer fylla olika roller från bild till bild: små miljödetaljer,
ett motivs berättande blickfång eller en naturlig del av en visad
livsmiljö. Välj organismer som passar motivet och kontrollera anatomi,
plats och årstid; namnge inte en osäker art. I icke-biologiska texter kan
en organism bära en tydlig, avsiktlig bildmetafor. Märk illustrationen som
gestaltning när den annars kan tas för dokumentation och använd inte
genererade motiv som datadiagram, fyndbevis eller dokumentära fotografier.
För portalbakgrunder gäller även [landskapsmanualen](portal-landscapes/README.md).

## Underhåll av källbiblioteket

**Bibliotekets täckning.** Allt avsiktligt sparat referensmaterial ska, efter deduplicering och verifiering, ha en sökbar post på en yta som respekterar källans åtkomst. Det är inte ett tematiskt urval. Registrering av en ny källa i vilket projekt som helst köar samma källidentitet, inte en separat kopia. Den öppna sajten får aldrig läsa privata index eller lagra privata referenser, fulltexter eller projektkopplingar i det offentliga repot. Håll sådana poster i godkänd privat sökväg eller registrera kvarstående åtkomstlucka utan publik exponering.

Sökning omfattar bibliografiska metadata och verifierade sammanfattningar, med ordsökning och citerad exakt fras. Verifiera båda i serverad version när sökningen ändras. Semantisk sökning är ett tillval enbart om den kan göras utan kostnad och utan att privata data lämnar tillåten miljö. Saknad sammanfattning eller sökförmåga är en dokumenterad rest, inte ett skäl att räkna en post som fullständigt behandlad.

Vid registrering eller rättelse köas källan för nästa ordinarie underhåll. Registrera stabil identitet (DOI eller verifierad kanonisk adress), senast belagda ändring, åtkomstklass, kategori, ämnestaggar, språkalias och en kort verifierad beskrivning. Registrera endast belagda användningar och deras returlänkar. Saknade datum eller beskrivningar får stå som okända. Den publika projektionen använder endast fält som stöds av det godkända schemat och offentliga bibliografiska metadata.

Stäm av alla registrerade inflöden minst tre gånger per vecka. Jämför varje samlings ändringsmarkör och varje berörd posts version med senaste verifierade genomgång. Granska nya och ändrade poster samt fel där förutsättningarna har ändrats. Matcha på stabil identitet före införande. Vid rättelse, indragning eller ändrad åtkomst spåras berörda användningar och korrigeras i samma projektion. Ett återkommande fel behåller sin undantagspost tills ny evidens finns. Flytta kontrollmarkören först efter verifierad behandling eller dokumenterat undantag.

Bygg berörda sökindex, källnät och underlag för taggmolnet från samma godkända version. Kontrollera identitet, antal, ämnesfilter och belagda returlänkar mot den serverade versionen. En fristående bibliografisk post kan ha noll användningar.

## Temarapporter

Ett tema har ett styrande original utanför det publika repot. Bara godkänd saktext lämnas till Explorations. Lägg en temarapports löpande publika utgåva i `vetenskaplig-briefing/tema-<temakod>/index.html`, eller en separat veckoutgåva i `vetenskaplig-briefing/tema-<temakod>-YYYY-wVV/index.html`. Använd temakod med gemener enligt `temarapporter/themes.js`. För in utgåvan i ordinarie briefingförteckning. Samma sakuppdatering ska finnas i det privata rapportoriginalet, med nyaste daterade avsnittet först.

Temaknappen och temakorten läser endast tidsstämplade publiceringar eller sakrevisioner i det befintliga `portal-senaste.json`. Kör ordinarie byggsteg och Pages-kvittot även vid temapublicering; markera en sakrevision med `--updated` enligt ovan. På så sätt blir kortet och räknaren inte orange för utkast, ombyggd layout eller en okvitterad publicering. Prova en riktig utgåva i temavyn och kontrollera att ett läst tema blir markerat på nytt först vid nästa kvitterade version. Läsmarkeringen är lokal i webbläsaren. Räknaren och de orange korten gäller endast olästa, kvitterade sakuppdateringar på innevarande datum i Europe/Stockholm. De nollställs vid svensk midnatt, utan att arkivet ändras. Redan publicerad bakgrundsläsning får länkas under rätt kort, men räknas aldrig som temautgåva eller ny uppdatering.

## Nyhetsrapporter

Läs `nyhetsrapporter/REDAKTION.md` inför varje nyhetsutgåva. Lägg granskad text i
`nyhetsrapporter/utgavor.json`. Byggaren skapar arkiv, direktlänkar, rapporter,
innehållsförteckning, portalindex och läsmanifest. Rör inte dessa för hand.
Behåll föregående verifierade läsindikator tills Pages har kvitterat innehållssläppet.

## Utskriftsversion för essäer

Alla publicerade essäer i portalens essälista och i Gränsessäer ska ha en färdig,
direkt nedladdningsbar A4-PDF. Det gemensamma läsarlagret placerar länken vid titeln.
Kör den ordinarie injiceringen före `python3 scripts/build_essay_pdfs.py` när en
essä eller dess figurer ändras. Committa den berörda PDF-filen och manifestet
samtidigt som essän. `python3 scripts/build_essay_pdfs.py --check` stoppar en
saknad eller inaktuell PDF i den ordinarie kontrollen. Renderingsinstruktioner
och prov finns i [docs/reader-tools.md](docs/reader-tools.md).
