import LegalPage from "@/app/components/LegalPage";
import { LEGAL_EFFECTIVE_FROM, operator } from "@/app/lib/operator";

export const metadata = {
  title: "Ochrana osobných údajov",
};

/**
 * Zásady ochrany osobných údajov (GDPR) a cookies. Text je vzor — pred
 * spustením predaja ho daj skontrolovať. Zoznam subdodávateľov musí
 * sedieť so skutočnosťou (Vercel, Neon, Stripe, Resend).
 */
export default function PrivacyPage() {
  const op = operator();
  return (
    <LegalPage title="Ochrana osobných údajov" updated={LEGAL_EFFECTIVE_FROM}>
      <p>
        Tu sa dozviete, aké osobné údaje služba {op.product} spracúva, prečo, ako dlho a aké
        máte práva. Platí pre používateľov (snúbencov, organizátorov) aj pre hostí svadieb.
      </p>

      <h2>1. Kto údaje spracúva</h2>
      <p>
        <strong>{op.name}</strong>, {op.address}, IČO {op.ico}, e-mail{" "}
        <a href={`mailto:${op.email}`}>{op.email}</a> (ďalej „prevádzkovateľ“).
      </p>
      <ul>
        <li>
          Pri <strong>účtoch používateľov a platbách</strong> je prevádzkovateľ{" "}
          <em>prevádzkovateľom</em> osobných údajov.
        </li>
        <li>
          Pri <strong>údajoch hostí</strong> (zoznam hostí, odpovede na pozvánku, playlist,
          fotky) rozhodujú o účele snúbenci, ktorí svadobnú stránku vytvorili. Prevádzkovateľ
          údaje spracúva iba v ich mene, ako <em>sprostredkovateľ</em>. Otázky k týmto údajom
          smerujte najmä na snúbencov, radi však pomôžeme aj my.
        </li>
      </ul>

      <h2>2. Aké údaje, prečo a ako dlho</h2>
      <ul>
        <li>
          <strong>Účet</strong>: meno, e-mail, heslo (iba zašifrovaný odtlačok), čas súhlasu s
          podmienkami. Účel: poskytovanie služby (plnenie zmluvy, čl. 6 ods. 1 písm. b GDPR).
          Uchovávame ich, kým máte účet. Po jeho zrušení údaje zmažeme do 30 dní.
        </li>
        <li>
          <strong>Platby a faktúry</strong>: meno, e-mail, fakturačná adresa, suma, dátum.
          Údaje o karte spracúva iba Stripe, my ich nevidíme. Účel: plnenie zmluvy a zákonná
          povinnosť (účtovníctvo, čl. 6 ods. 1 písm. c GDPR). Uchovávame ich 10 rokov podľa
          zákona o účtovníctve.
        </li>
        <li>
          <strong>Údaje hostí</strong>: meno, účasť, stravovacie obmedzenia (môžu prezrádzať
          zdravotný stav, napr. celiakiu, preto ich vypĺňajte iba dobrovoľne), odkaz pre
          snúbencov, navrhnuté pesničky, nahraté fotky a meno pri nich. Účel: organizácia
          svadby v mene snúbencov. Uchovávajú sa, kým snúbenci stránku nezmažú.
        </li>
        <li>
          <strong>Prihlásenia a zabezpečenie</strong>: záznamy o prihlásení, počet neúspešných
          pokusov, IP adresa pri registrácii a obnove hesla. Účel: ochrana pred zneužitím
          (oprávnený záujem, čl. 6 ods. 1 písm. f GDPR). Uchovávame ich najviac 30 dní,
          prihlásenie do jeho skončenia.
        </li>
        <li>
          <strong>Komunikácia</strong>: e-maily, ktoré nám pošlete, a e-maily od služby
          (obnovenie hesla, potvrdenie platby, upozornenie na potvrdenú účasť). Nie sú to
          reklamné e-maily a newsletter neposielame.
        </li>
      </ul>

      <h2>3. Komu údaje poskytujeme</h2>
      <p>
        Údaje nepredávame. Na prevádzku služby využívame týchto subdodávateľov
        (sprostredkovateľov):
      </p>
      <ul>
        <li>
          <strong>Vercel Inc.</strong> (USA): hosting stránky a úložisko fotiek.
        </li>
        <li>
          <strong>Neon Inc.</strong> (USA): databáza.
        </li>
        <li>
          <strong>Stripe Payments Europe, Ltd.</strong> (Írsko): platby a faktúry.
        </li>
        <li>
          <strong>Resend Inc.</strong> (USA): odosielanie e-mailov.
        </li>
      </ul>
      <p>
        Pri prenose do USA sa spoliehame na rámec ochrany údajov EÚ a USA (Data Privacy
        Framework) alebo štandardné zmluvné doložky Európskej komisie. Údaje môžeme poskytnúť
        aj orgánom verejnej moci, ak to vyžaduje zákon.
      </p>

      <h2>4. Cookies a úložisko v prehliadači</h2>
      <p>
        Používame iba technicky nevyhnutné úložisko, preto od vás nežiadame súhlas s cookies:
      </p>
      <ul>
        <li>
          <code>wedding_session</code> (cookie): udrží vás prihlásených. Platí najviac 30 dní.
        </li>
        <li>
          Úložisko prehliadača (localStorage) na stránke playlistu a fotiek: pamätá si vaše
          meno a hlasy, aby ste ich nemuseli zadávať znova. Neopúšťa váš prehliadač, kým
          niečo neodošlete.
        </li>
      </ul>
      <p>Analytické ani reklamné cookies nepoužívame.</p>

      <h2>5. Vaše práva</h2>
      <p>Máte právo:</p>
      <ul>
        <li>na prístup k svojim údajom a ich kópiu,</li>
        <li>na opravu nesprávnych údajov,</li>
        <li>na vymazanie („zabudnutie“),</li>
        <li>na obmedzenie spracúvania,</li>
        <li>na prenosnosť údajov,</li>
        <li>namietať proti spracúvaniu na základe oprávneného záujmu,</li>
        <li>
          podať sťažnosť na Úrade na ochranu osobných údajov SR (
          <a href="https://dataprotection.gov.sk" target="_blank" rel="noreferrer">
            dataprotection.gov.sk
          </a>
          ).
        </li>
      </ul>
      <p>
        Žiadosť pošlite na <a href={`mailto:${op.email}`}>{op.email}</a>. Vybavíme ju do
        jedného mesiaca. Ako hosť môžete svoje odpovede kedykoľvek upraviť na stránke svadby
        alebo požiadať snúbencov o ich zmazanie.
      </p>

      <h2>6. Zabezpečenie</h2>
      <p>
        Spojenie je šifrované (HTTPS). Heslá ukladáme iba ako odtlačok (scrypt). Prístup do
        administrácie svadby majú iba jej organizátori. Údaje svadieb sú navzájom oddelené.
      </p>
    </LegalPage>
  );
}
