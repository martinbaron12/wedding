import { CreatePage, createPageMetadata, type CreatePageProps } from "./lib/create-page";

export const generateMetadata = (props: CreatePageProps) => createPageMetadata("countdown", props);

/** Vytvorenie odpočtu — odpočet je prvý. */
export default function CountdownCreatePage(props: CreatePageProps) {
  return <CreatePage primary="countdown" {...props} />;
}
