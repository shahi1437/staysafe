import { BANGLADESH_DIVISIONS } from '../data/bangladeshLocations';

const letters = (s: string) => s.toLowerCase().replace(/ district$/, '').replace(/[^a-z]/g, '');
const bangla = (s: string) => s.normalize('NFC').replace(/জেলা|\s/g, '');
/** Other spellings of the names used in the forms. */
const SPELLINGS: Record<string, string> = {
  chapainababganj: 'chapainawabganj', nawabganj: 'chapainawabganj', netrakona: 'netrokona', comilla: 'cumilla', bogra: 'bogura', jessore: 'jashore',
  barisal: 'barishal', chittagong: 'chattogram', maulvibazar: 'moulvibazar', jhalakathi: 'jhalokati', jhalokathi: 'jhalokati',
  khagrachari: 'khagrachhari', laxmipur: 'lakshmipur', jhenidah: 'jhenaidah',
};

/** Finds the district of the forms for a name from a map service, in Bangla or English. */
export async function findDistrict(name: string | undefined): Promise<{ division: string; city: string } | null> {
  if (!name) return null;
  let english = name;
  if (/[\u0980-\u09ff]/.test(name)) {
    // The bilingual list is large, so it loads only here.
    const { BD_DISTRICTS } = await import('../data/bdLocationHierarchy');
    english = BD_DISTRICTS.find((d) => bangla(d.bnName) === bangla(name))?.name ?? '';
  }
  const key = SPELLINGS[letters(english)] ?? letters(english);
  if (!key) return null;
  for (const division of BANGLADESH_DIVISIONS) {
    const city = division.districts.find((d) => letters(d) === key);
    if (city) return { division: division.division, city };
  }
  return null;
}
