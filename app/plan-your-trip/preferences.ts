import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min';

export const experiences = {
  safari: { label: 'Wildlife safari', photo: '/media/a1971bcc9c44ffcc-v2.webp' },
  kilimanjaro: { label: 'Kilimanjaro trek', photo: '/media/fe4e8edc5ea79969-v2.webp' },
  zanzibar: { label: 'Zanzibar beach', photo: '/media/321cb03056309b27-v2.webp' },
  other: { label: 'Other tours', photo: '/media/85c7eeadadef521d-v2.webp' },
} as const;

export type Experience = keyof typeof experiences;

export const parties = [
  { value: 'solo', label: 'Solo', photo: '/media/f131cc24760bfd2f-v2.webp' },
  { value: 'partner', label: 'With a partner', photo: '/media/planner-partner-safari-overlook.webp' },
  { value: 'family', label: 'As a family', photo: '/media/planner-family-wildlife.webp' },
  { value: 'group', label: 'With a group', photo: '/media/ff4c20a3073ac726-v2.webp' },
] as const;

export const durationOptions: Record<Experience, readonly (readonly [string, string])[]> = {
  safari: [['2–3 days', 'A short safari escape'], ['4–6 days', 'The highlights of Tanzania'], ['7–9 days', 'Time to explore more'], ['10+ days', 'An extended safari']],
  kilimanjaro: [['5 days', 'A shorter mountain itinerary'], ['6 days', 'An extra day on the mountain'], ['7 days', 'More time to acclimatise'], ['8 days', 'A longer mountain experience']],
  zanzibar: [['2–5 days', 'A taste of island life'], ['6–9 days', 'Time to unwind'], ['10+ days', 'An extended island stay']],
  other: [['2–5 days', 'A short getaway'], ['6–9 days', 'Time for more experiences'], ['10+ days', 'An extended adventure']],
} as const;

export const accommodations = [
  ['Budget', 'Simple stays that keep costs down'],
  ['Mid-range', 'Comfortable lodges and tented camps'],
  ['Luxury', 'Exceptional stays in standout locations'],
  ['Not sure yet', 'Compare options with your planner'],
] as const;
export const climbChoices = ['Group climb', 'Private climb', 'Not sure yet'] as const;
export const dateFlexOptions = ['Exact dates', '± 1 day', '± 2 days', '± 3 days', '± 7 days'] as const;
export const contactOptions = ['Email', 'WhatsApp'] as const;

const countryCodes = `
  AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ
  CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR
  GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP
  KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT
  MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW
  SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG
  UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW
`.trim().split(/\s+/);
const countryNames = new Intl.DisplayNames('en', { type: 'region' });
const countrySort = new Intl.Collator('en');

const countryOption = <Code extends string>(code: Code) => ({
  code,
  name: countryNames.of(code) ?? code,
  flag: String.fromCodePoint(...Array.from(code, letter => 0x1f1e6 + letter.charCodeAt(0) - 65)),
});
const byName = (left: { name: string }, right: { name: string }) => countrySort.compare(left.name, right.name);

export const countries = countryCodes.map(countryOption).sort(byName);
export const phoneCountries = getCountries().map(code => ({
  ...countryOption(code), callingCode: `+${getCountryCallingCode(code)}`,
})).sort(byName);

export function parsePlannerPhone(value: string, country?: CountryCode) {
  const number = parsePhoneNumberFromString(value, { defaultCountry: country, extract: false });
  return number?.isPossible() && !number.ext ? number : undefined;
}

export const monthNames = Array.from({ length: 12 }, (_, month) => new Intl.DateTimeFormat('en-GB', {
  month: 'long', timeZone: 'UTC',
}).format(new Date(Date.UTC(2026, month, 1))));

export type Preferences = {
  trips: Experience[];
  party: string;
  adults: number;
  teenagers: number;
  children: number;
  dateMode: string;
  month: number;
  start: string;
  end: string;
  flexibility: string;
  durations: Partial<Record<Experience, string>>;
  accommodation: string;
  climb: string;
  budget: string;
  notes: string;
};

export const emptyPreferences: Preferences = {
  trips: [], party: '', adults: 1, teenagers: 0, children: 0,
  dateMode: '', month: 0, start: '', end: '', flexibility: 'Exact dates',
  durations: {}, accommodation: '', climb: '', budget: '', notes: '',
};

export function listBudgets(trips: readonly Experience[]) {
  const brackets = trips.length >= 3
    ? ['$2,000–$6,000', '$6,000–$8,000', '$8,000–$10,000', '$10,000+']
    : ['$2,000–$4,000', '$4,000–$6,000', '$6,000+'];
  return ['Under $2,000', ...brackets, 'Not sure yet'];
}

export function needsAccommodation(trips: readonly Experience[]) {
  return trips.some(trip => trip !== 'kilimanjaro');
}

export function validStep(step: number, values: Preferences, today: string) {
  const currentYear = Number(today.slice(0, 4));
  switch (step) {
    case 1: return values.trips.length > 0;
    case 2:
      return parties.some(party => party.value === values.party)
        && [values.adults, values.teenagers, values.children].every((count, index) =>
          Number.isInteger(count) && count >= (index === 0 ? 1 : 0) && count <= 99);
    case 3:
      if (values.dateMode === 'flexible') return true;
      if (values.dateMode === 'specific') return /^\d{4}-\d{2}-\d{2}$/.test(values.start)
        && /^\d{4}-\d{2}-\d{2}$/.test(values.end) && values.start >= today && values.end >= values.start;
      return /^\d{4}$/.test(values.dateMode) && Number(values.dateMode) >= currentYear
        && Number(values.dateMode) <= currentYear + 2 && Number.isInteger(values.month)
        && values.month >= (Number(values.dateMode) === currentYear ? Number(today.slice(5, 7)) : 1) && values.month <= 12;
    case 4:
      return values.trips.every(trip => durationOptions[trip].some(([duration]) => duration === values.durations[trip]));
    case 5:
      return (!needsAccommodation(values.trips) || accommodations.some(([label]) => label === values.accommodation))
        && (!values.trips.includes('kilimanjaro') || climbChoices.some(climb => climb === values.climb));
    case 6: return listBudgets(values.trips).includes(values.budget);
    default: return true;
  }
}

export function firstIncompleteStep(values: Preferences, today: string) {
  return [1, 2, 3, 4, 5, 6].find(step => !validStep(step, values, today));
}

export function tripSummary(values: Preferences) {
  const dates = values.dateMode === 'flexible' ? 'Flexible dates' : values.dateMode === 'specific'
    ? [`${values.start} to ${values.end}`, values.flexibility !== 'Exact dates' ? values.flexibility : ''].filter(Boolean).join(' · ')
    : `${monthNames[values.month - 1]} ${values.dateMode}`;
  const group = [
    [values.adults, 'adult', 'adults'],
    [values.teenagers, 'teenager', 'teenagers'],
    [values.children, 'child', 'children'],
  ] as const;
  const party = parties.find(item => item.value === values.party)?.label;
  const travellers = group.filter(([count]) => count > 0).map(([count, single, plural]) => `${count} ${count === 1 ? single : plural}`).join(', ');
  const preferences = [
    needsAccommodation(values.trips) ? values.accommodation : '',
    values.trips.includes('kilimanjaro') ? values.climb : '',
  ].filter(Boolean).join(' · ');
  return [
    { label: 'Experiences', value: values.trips.map(trip => experiences[trip].label).join(', ') },
    { label: 'Travellers', value: [party, travellers].filter(Boolean).join(' · ') },
    { label: 'Dates', value: dates },
    { label: 'Duration', value: values.trips.map(trip => `${experiences[trip].label}: ${values.durations[trip]}`).join(' · ') },
    { label: 'Preferences', value: preferences },
    { label: 'Budget', value: values.budget === 'Not sure yet' ? values.budget : `${values.budget} per person` },
    { label: 'Trip notes', value: values.notes.trim() || 'No additional preferences' },
  ];
}
