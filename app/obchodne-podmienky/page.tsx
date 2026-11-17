import Link from "next/link";

import LegalPage from "@/app/components/LegalPage";
import { formatPrice } from "@/app/lib/billing";
import { LEGAL_EFFECTIVE_FROM, operator } from "@/app/lib/operator";

export const metadata = {
  title: "Obchodné podmienky",
};

/**
 * Všeobecné obchodné podmienky. Text je vzor — pred spustením predaja ho
 * daj skontrolovať právnikovi. Pri zmene zvýš LEGAL_EFFECTIVE_FROM
 * (app/lib/operator.ts).
 */
export default function TermsPage() {
  const op = operator();
  const price = formatPrice();
  return (
    <LegalPage title="Obchodné podmienky" updated={LEGAL_EFFECTIVE_FROM}>
      <h2>1. Úvodné ustanovenia</h2>
      <p>
        Tieto obchodné podmienky upravujú používanie služby {op.product} (ďalej „služba“) a
        nákup zverejnenia svadobnej stránky. Prevádzkovateľom a predávajúcim je{" "}
        <strong>{op.name}</strong>, so sídlom {op.address}, IČO {op.ico}
        {op.icDph ? `, IČ DPH ${op.icDph}` : ""}, zapísaný v {op.register} (ďalej
        „prevádzkovateľ“). Kontakt: <a href={`mailto:${op.email}`}>{op.email}</a>.
      </p>
      <p>
        Používateľom je osoba, ktorá si v službe založí účet (ďalej „používateľ“). Registráciou
        používateľ potvrdzuje, že sa s týmito podmienkami oboznámil a súhlasí s nimi.
      </p>

      <h2>2. Služba</h2>
      <p>
        Služba umožňuje vytvoriť svadobnú stránku na vlastnej adrese a spravovať zoznam hostí,
        pozvánky, potvrdzovanie účasti, zasadací poriadok, playlist a fotogalériu. Svadobnú
        stránku si používateľ vytvorí a pripraví zadarmo. Hosťom sa zobrazí až po zaplatení
        zverejnenia.
      </p>
      <p>
        Prevádzkovateľ sa snaží o nepretržitú dostupnosť služby, nezaručuje ju však. Službu
        môže meniť a zlepšovať. Podstatné funkcie zaplatenej stránky počas trvania zmluvy
        neodoberie.
      </p>

      <h2>3. Cena a platba</h2>
      <p>
        Zverejnenie jednej svadobnej stránky stojí jednorazovo <strong>{price}</strong>.
        {op.icDph
          ? " Cena je vrátane DPH."
          : " Prevádzkovateľ nie je platiteľom DPH."}{" "}
        Cena platí v čase objednávky a je uvedená pri tlačidle na zaplatenie.
      </p>
      <p>
        Platí sa kartou alebo inou metódou ponúknutou platobnou bránou Stripe (Stripe Payments
        Europe, Ltd.). Údaje o karte prevádzkovateľ nevidí ani neukladá. Zmluva je uzavretá
        zaplatením. Stránka sa zverejní hneď po prijatí platby. Doklad o kúpe (faktúra)
        príde na e-mail zadaný pri platbe.
      </p>

      <h2>4. Trvanie a zrušenie</h2>
      <p>
        Zaplatená stránka ostane zverejnená počas trvania služby, najmenej však{" "}
        <strong>24 mesiacov</strong> od zaplatenia. Ak by prevádzkovateľ službu ukončil skôr,
        oznámi to aspoň 60 dní vopred e-mailom a umožní stiahnuť obsah (zoznam hostí a
        fotografie).
      </p>
      <p>
        Používateľ môže stránku kedykoľvek skryť alebo zmazať v časti Nastavenia. Zmazanie je
        nevratné a za nevyužitý čas sa peniaze nevracajú.
      </p>

      <h2>5. Odstúpenie od zmluvy</h2>
      <p>
        Spotrebiteľ môže od zmluvy uzavretej na diaľku odstúpiť do 14 dní od jej uzavretia.
        Zverejnenie stránky je však digitálny obsah poskytovaný ihneď. Pred zaplatením
        používateľ výslovne súhlasí so začatím poskytovania pred uplynutím lehoty na
        odstúpenie a berie na vedomie, že zverejnením stránky právo na odstúpenie stráca
        (zákon č. 108/2024 Z. z. o ochrane spotrebiteľa).
      </p>
      <p>
        Ak stránka nefunguje, ako má, napíšte nám. Ak chybu neodstránime v primeranom čase,
        vrátime celú sumu.
      </p>

      <h2>6. Reklamácie</h2>
      <p>
        Vady služby (napr. stránka sa nezobrazuje, nefunguje potvrdzovanie účasti) reklamujte
        e-mailom na <a href={`mailto:${op.email}`}>{op.email}</a> s popisom problému a adresou
        stránky. Reklamáciu vybavíme bez zbytočného odkladu, najneskôr do 30 dní. Ak chybu
        nemožno odstrániť, primerane znížime cenu alebo vrátime platbu.
      </p>

      <h2>7. Povinnosti používateľa a obsah</h2>
      <ul>
        <li>
          Za obsah stránky (texty, fotografie, údaje hostí) zodpovedá používateľ. Smie
          nahrávať iba obsah, na ktorý má práva, a údaje osôb, ktoré mu ich poskytli.
        </li>
        <li>
          Je zakázaný obsah, ktorý porušuje zákon alebo práva iných (napr. nenávistný,
          pornografický, cudzie autorské diela bez povolenia). Takýto obsah môže
          prevádzkovateľ odstrániť a stránku skryť.
        </li>
        <li>Používateľ chráni svoje prihlasovacie údaje a nesprístupňuje účet iným.</li>
        <li>Je zakázané zasahovať do fungovania služby alebo ju zneužívať (napr. na spam).</li>
      </ul>

      <h2>8. Osobné údaje hostí</h2>
      <p>
        Údaje hostí (mená, odpovede na pozvánku, stravovanie, fotky) do služby zadáva používateľ
        alebo sami hostia. Prevádzkovateľ ich spracúva iba na to, aby služba fungovala, ako
        sprostredkovateľ v mene používateľa. Nepoužíva ich na iné účely, nepredáva ich a
        sprístupňuje ich iba subdodávateľom uvedeným v{" "}
        <Link href="/ochrana-osobnych-udajov">zásadách ochrany osobných údajov</Link>.
        Prevádzkovateľ údaje chráni primeranými technickými opatreniami. O porušení ochrany
        údajov používateľa bez zbytočného odkladu informuje. Po zmazaní stránky sa údaje
        zmažú, zo záloh najneskôr do 30 dní.
      </p>

      <h2>9. Zodpovednosť</h2>
      <p>
        Prevádzkovateľ nezodpovedá za škodu spôsobenú obsahom, ktorý vložil používateľ alebo
        hostia, ani za nedostupnosť spôsobenú tretími stranami (hosting, výpadok internetu).
        Odporúčame si dôležité údaje (zoznam hostí, fotky) priebežne ukladať aj inde. Zákonné
        práva spotrebiteľa tým nie sú dotknuté.
      </p>

      <h2>10. Riešenie sporov</h2>
      <p>
        Ak spotrebiteľ nie je spokojný s vybavením reklamácie, môže prevádzkovateľa požiadať
        o nápravu. Ak prevádzkovateľ odpovie zamietavo alebo do 30 dní neodpovie, spotrebiteľ
        môže podať návrh na alternatívne riešenie sporu Slovenskej obchodnej inšpekcii (
        <a href="https://www.soi.sk" target="_blank" rel="noreferrer">
          www.soi.sk
        </a>
        ) alebo inému oprávnenému subjektu. Dozor vykonáva Slovenská obchodná inšpekcia.
      </p>

      <h2>11. Záverečné ustanovenia</h2>
      <p>
        Vzťahy neupravené týmito podmienkami sa riadia právom Slovenskej republiky, najmä
        Občianskym zákonníkom a zákonom o ochrane spotrebiteľa. Prevádzkovateľ môže podmienky
        zmeniť. Zmenu oznámi e-mailom aspoň 14 dní vopred a na zaplatené zverejnenie sa
        vzťahujú podmienky platné v čase platby.
      </p>
    </LegalPage>
  );
}
