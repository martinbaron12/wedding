import { CreatePage, createPageMetadata, type CreatePageProps } from "../odpocet/lib/create-page";

export const generateMetadata = (props: CreatePageProps) => createPageMetadata("save-the-date", props);

/** Vytvorenie Save the Date — Save the Date je prvé. */
export default function SaveTheDateCreatePage(props: CreatePageProps) {
  return <CreatePage primary="save-the-date" {...props} />;
}
