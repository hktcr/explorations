# Nyhetsrapporter i Explorations

## Varje ny utgåva har två delar

Detta gäller morgon, lunch och kväll från och med nästa utgåva. Låt tidigare utgåvor behålla sin form.

### Nyheter i korthet

Börja med en kort lista. Sikta på tre till fem skilda nyheter, färre när nyhetsläget motiverar det. Ge varje nyhet en egen sakrubrik och ett enda kort stycke på en eller två meningar. Berätta vad som har hänt och varför det spelar roll. Länka direkt till det relevanta underlaget vid varje notis med ett begripligt källnamn. Läsaren ska kunna nöja sig med överblicken.

### Ett utforskande reportage

Välj en aktuell fråga, nyhet eller ett fenomen. Börja urvalet med att belägga vad som gör ämnet angeläget just nu. Det kan vara ett nytt resultat, ett beslut, en iakttagelse eller en fråga som åter blivit aktuell. Gör den kopplingen tydlig tidigt i reportaget. Om den finns i listan ska notisen ge beskedet och reportaget undersöka något som beskedet lämnar öppet. Exempelvis kan notisen ange fångstkvoten för rödspätta i Kattegatt. Reportaget kan följa hur forskare försöker få reda på hur mycket fisk som faktiskt finns i havet.

Kontrollera före skrivandet om frågan hör till ett sparat pågående tema. Läs det styrande temaoriginalet och sök i tidigare utgåvor i nyhetsarkivet. Använd temakoderna i temarapporter/themes.js där de finns. Kontrollera den faktiska kopplingen genom att läsa texterna. Ett gemensamt ämnesord räcker inte.

* **Första reportaget om frågan.** Ta läsaren med från början. Hur uppstod frågan, vad behöver man förstå för att kunna följa den och vilka händelser eller upptäckter ledde fram till dagens läge? Förklara centrala begrepp när de behövs. Låt den aktuella nyheten få sin betydelse genom berättelsen.
* **Fortsättning på ett sparat tema.** Utgå från vad vi visste och vilken fråga vi lämnade öppen i tidigare reportage. Ge en kort återblick så att också en ny läsare kommer in i berättelsen. Följ sedan vad som hänt sedan dess. Visa vilka slutsatser som håller, vad som behöver omprövas och vilken fråga som nu återstår. Knyt an till de relevanta reportagen med titel och datum. Länka direkt till respektive publicerat reportage via utgåvans adress och artikelankare. Lägg länkarna sist i sources med etiketten ”Tidigare reportage i temat” följd av titel och datum. Behåll självständiga originalkällor för sakuppgifterna.

Finns temat sparat men ännu inget publicerat reportage, skriv från början och använd den tidigare bevakningen som underlag. Skilj bakgrundsessäer och temarapporter från tidigare nyhetsreportage. Vid osäker historik ska texten stå på egna ben utan påståenden om att den är först. Kontrollera länkmålen och för in den nya verifierade adressen, datumet och den öppna frågan i det befintliga temats privata historik efter publicering. Publicera inga privata pekare.

Använd Explorations arbetssätt för vetenskapsberättande. Låt en ämneskunnig berättare och en kritisk läsare pröva frågan och berättelsens röda tråd före slutgranskningen. Börja i en belagd detalj, en iakttagelse eller en gåta. Inga påhittade scener, citat eller intervjuer. Följ frågan genom originalmaterialet. Visa hur kunskapen kom till, förklara mekanismen på begriplig svenska och pröva den starkaste alternativa tolkningen mot oberoende belägg. Låt konsekvenserna bli konkreta. Återvänd till öppningen med ett svar och precisera vad som ännu är osäkert och vilken observation som skulle kunna ändra bilden.

Ge reportaget ordentligt utrymme i flera sammanhängande stycken. Låt frågan styra längden. Undvik ett utbyggt referat av notiserna. Byt ämne om underlaget är för tunt. Kontrollera påståenden mot originalen och länka till dem vid reportaget. Följ samma krav på två oberoende godkännanden som nedan.

### Så visas delarna

Använd ordningen i articles. Lägg varje notis som en egen post med category "Nyheter i korthet" och ett stycke i paragraphs. Lägg exakt ett reportage sist med category "Reportage", egen rubrik, eget beständigt id, flera stycken och egna sources. Behåll ämnesord i rubrikerna. Använd byggarens befintliga innehållslista, direktlänkar och källänkar. Kontrollera i läsvyn att det går att skumma notiserna, öppna varje källa och hoppa direkt till reportaget. Godkänn ingen ny utgåva som saknar någon del.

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
