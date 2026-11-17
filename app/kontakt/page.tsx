import LegalPage from "@/app/components/LegalPage";
import { operator } from "@/app/lib/operator";

export const metadata = {
  title: "Kontakt",
};

export default function ContactPage() {
  const op = operator();
  return (
    <LegalPage title="Kontakt">
      <p>
        S otázkami k službe, platbe, faktúre alebo s problémom so stránkou nám napíšte na{" "}
        <a href={`mailto:${op.email}`}>{op.email}</a>. Odpovedáme spravidla do 2 pracovných dní.
      </p>
      <p>Do správy prosím uveďte adresu svojej svadobnej stránky a e-mail, ktorým sa prihlasujete.</p>

      <h2>Hosť svadby?</h2>
      <p>
        Ak ste hosť a máte otázku k svadbe (termín, miesto, kód z pozvánky), obráťte sa prosím
        priamo na snúbencov — obsah ich stránky spravujú oni.
      </p>

      <h2>Prevádzkovateľ</h2>
      <p>
        {op.name}
        <br />
        {op.address}
        <br />
        IČO: {op.ico}
        {op.dic && (
          <>
            <br />
            DIČ: {op.dic}
          </>
        )}
        {op.icDph && (
          <>
            <br />
            IČ DPH: {op.icDph}
          </>
        )}
        <br />
        {op.register}
      </p>
    </LegalPage>
  );
}
