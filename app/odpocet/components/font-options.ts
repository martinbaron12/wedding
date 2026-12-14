import type { PickerOption } from "@/app/components/Picker";

import { FONTS, fontFamily, type FontDef } from "../lib/designs";

const KIND_LABELS: Record<FontDef["kind"], string> = {
  serif: "Pätkové",
  script: "Písané",
  sans: "Bezpätkové",
  display: "Ozdobné",
};

/** Písma pre `Picker` — s náhľadom písma a filtrom podľa druhu. */
export function fontOptions(filter?: (f: FontDef) => boolean): PickerOption<string>[] {
  return FONTS.filter((f) => !filter || filter(f)).map((f) => ({
    value: f.id,
    label: f.label,
    style: { fontFamily: fontFamily(f.id) },
    tag: { key: f.kind, label: KIND_LABELS[f.kind] },
  }));
}
