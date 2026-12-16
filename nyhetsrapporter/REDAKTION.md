# Nyhetsrapporter i Explorations

## Före urvalet

Läs senaste utgåvans öppna frågor. Kontrollera vad som faktiskt hänt sedan dess i originalkällorna. Följ ett väntat besked till utfall och länka till den nya källan. Ange vad som återstår att besluta eller mäta. Ge tillräcklig bakgrund för att en ny läsare ska kunna följa med. En tidigare privat text får aldrig beskrivas som publicerad.

Låt morgonen ge överblick, lunchutgåvan fånga nytillkomna besked och kvällen förklara viktiga förändringar. Behåll omvärldsbevakningen och välj gärna konkreta svenska och regionala exempel inom skola, samhälle, forskning, natur och teknik. Prioritera konsekvenser och ändrad kunskap. Avstå från upprepning och utfyllnad.

## Redigering och kontroll

* Skriv den viktigaste förändringen i rubriken eller börja med en uppriktig fråga som texten besvarar. Dela upp längre stycken och visa hur mekanismen fungerar.
* Skilj händelsedatum från källans publiceringsdatum. Kontrollera siffror, nämnare, urval, tidsperiod, geografisk räckvidd, källornas beroende och vad resultatet faktiskt medger. Skilj plan, politisk överenskommelse, formellt beslut och uppmätt utfall.
* Läs relevanta original. Lägg namngivna länkar under varje artikel. Håll en egen pedagogisk tillämpning åtskild från källans slutsats.
* Kontrollera tidskänsliga uppgifter igen vid fördröjning. Byt till aktuell utgåva om nyhetsläget hunnit ändras. Registrera verklig källkontroll med tidszon. Två oberoende granskare ska godkänna exakt samma sluttext i sak och redaktionellt. Granskningsprotokoll och arbetskopior stannar privat.

## Bygg och publicera

1. Börja med aktuell huvudgren och det privata manusets godkända revision. Lägg endast den godkända utgåvan först i utgavor.json. Använd id EX-NYHET-ÅÅÅÅMMDD-MORGON-R2 med aktuellt datum, rätt pass (MORGON, LUNCH eller KVALL) och revision. Ange checkedAt i ISO-format med tidszon samt articles med beständigt id, category, title, paragraphs och sources. Källor består av par med namn och publik HTTPS-adress. Behåll tidigare länkar och tider. archiveAt är reserverat för de tre historiska utgåvorna vid införandet.
2. Följ publiceringsrutinen i roten. Kör också python3 -m unittest discover -s tests och node --test. Kontrollera rubrik, källor, direktlänkar, lässtatus och sökning för just denna utgåva. Kontrollera att en ny händelse finns i portal-publiceringar.json under nyheter. En teknisk ombyggnad ska inte ge en ny händelse.
3. Publicera innehållet atomiskt. Kör python3 scripts/portal_publication_receipt.py COMMIT efter verifierat Pages-släpp. Kontrollera att samma adress och faktiska tid återfinns i både portal-senaste.json och nyhetsrapporter/manifest.json. Bygg och testa igen, publicera tidskvittot och läs tillbaka de publika filerna. Använd aldrig klockan vid schemastart som publiceringstid.
4. Den ordinarie bevakningen av titelindexet hanterar notisen. Kontrollera att exakt en notis nått avsedd kanal. Vid uteblivet kvitto, kontrollera hoppet från utgåva till index och sedan kanalhistoriken innan omförsök. Låt historiska införanden, bildbyten och utkast förbli tysta.
