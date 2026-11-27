/**
 * Celá svadobná stránka (/) ešte nie je spustená — na produkcii beží iba
 * Save the Date a odpočet. Kým je `false`, odkazy na svadobnú stránku sa
 * menia na „pripravujeme“ a logo vedie na domovskú stránku Save the Date / odpočtu.
 * Zapne sa premennou NEXT_PUBLIC_WEDDING_SITE_READY=1.
 */
export const WEDDING_SITE_READY = process.env.NEXT_PUBLIC_WEDDING_SITE_READY === "1";
