import type { PickerOption } from "@/app/components/Picker";
import { categoryOf, type CategoryDef } from "@/app/lib/checklist";

/** Úlohy checklistu pre `Picker` — skupiny „Na riešenie / Hotové", filter podľa kategórie. */
export function taskPickerOptions(
  tasks: { id: number; title: string; done: boolean; category: string }[],
  categories: CategoryDef[],
): PickerOption<number>[] {
  return [false, true].flatMap((done) =>
    tasks
      .filter((t) => t.done === done)
      .map((t) => {
        const c = categoryOf(categories, t.category);
        return {
          value: t.id,
          label: t.title,
          emoji: done ? "✓" : undefined,
          group: done ? "Hotové" : "Na riešenie",
          tag: { key: c.key, label: c.label, emoji: c.emoji },
          muted: done,
        };
      }),
  );
}
