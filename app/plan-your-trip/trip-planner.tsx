'use client';

import { photoSources } from '../../data/photo-sources';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { PhoneCountryPicker } from './phone-country-picker';
import { whatsappUrl } from '../whatsapp-widget';

import {
  accommodations, climbChoices, contactOptions, countries, dateFlexOptions, durationOptions,
  emptyPreferences, experiences, firstIncompleteStep, listBudgets, monthNames,
  needsAccommodation, parsePlannerPhone, parties, phoneCountries, tripSummary, validStep, type Experience, type Preferences,
} from './preferences';
import styles from './planner.module.css';

const email = 'info@ncsafaris.com';
const trip = 'Tanzania trip planner';
const calendarIcon = 'd4f66d4f61b5f63d.svg';
const mailIcon = '2cfb40e10eddd603.svg';
const steps = [
  { title: 'What would you like to experience?', icon: '6eae4bdc1e9812e4.svg' },
  { title: 'Who are you travelling with?', icon: '5b1953f250df9351.svg' },
  { title: 'When would you like to travel?', icon: calendarIcon },
  { title: 'How long would you like to stay?', icon: '4bc50fc70d5d67f5.svg' },
  { title: 'A few more details', icon: 'd6410c308f6966c5.svg' },
  { title: 'What’s your budget per person?', icon: 'd7689d0927bda096.svg' },
  { title: 'Tell us about your ideal trip', icon: '8d2c2ba517331087.svg' },
  { title: 'How can we reach you?', icon: mailIcon },
];
const draftKey = 'nc-safaris-trip-planner-v1';
const contactDefaults = { firstName: '', country: '', email: '', phoneCountry: '', phone: '', method: 'Email' };

const durationIcons = [
  <path key="short" d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2" />,
  <path key="standard" d="M7 3v4m10-4v4M4 10h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm4 10h4" />,
  <path key="long" d="M7 3v4m10-4v4M4 10h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm3 9h1m4 0h1m-6 4h1m4 0h1" />,
  <path key="extended" d="M7 3v4m10-4v4M4 10h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm6 8v5m-2.5-2.5h5" />,
];

const accommodationIcons: Record<(typeof accommodations)[number][0], ReactNode> = {
  Budget: <path d="M3 21h18L12 4 3 21Zm5 0 4-7 4 7" />,
  'Mid-range': <path d="M3 18v3m18-3v3M3 11h18a1 1 0 0 1 1 1v6H2v-6a1 1 0 0 1 1-1Zm2 0V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M12 8v3" />,
  Luxury: <path d="m12 22 9-11-4-6H7l-4 6 9 11Zm0 0 3-11-2-6m-1 17L9 11l2-6m10 6H3" />,
  'Not sure yet': <><circle cx="12" cy="12" r="9" /><path d="M9.3 9a2.75 2.75 0 1 1 4.4 2.2c-1 .7-1.7 1.2-1.7 2.3m0 3h.01" /></>,
};

const climbIcons: Record<(typeof climbChoices)[number], ReactNode> = {
  'Group climb': <><circle cx="9" cy="8" r="3" /><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m1-15a3 3 0 0 1 0 6m4 9v-2a4 4 0 0 0-3-3.9" /></>,
  'Private climb': <><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v2" /></>,
  'Not sure yet': accommodationIcons['Not sure yet'],
};

const contactIcons = { Email: mailIcon, WhatsApp: '44737c8a0412e515.svg' };

function localDate() {
  const today = new Date();
  return [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
}

function restoreDraft(today: string) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(draftKey) || 'null');
    const values = { ...emptyPreferences, ...saved?.values } as Preferences;
    if (!saved || !Array.isArray(values.trips) || !values.durations || typeof values.durations !== 'object'
      || Object.entries(emptyPreferences).some(([key, value]) => typeof values[key as keyof Preferences] !== typeof value)) return null;
    values.trips = [...new Set(values.trips.filter(trip => Object.hasOwn(experiences, trip)))];
    values.notes = values.notes.slice(0, 2000);
    const step = Math.min(Math.max(Math.trunc(Number(saved.step)) || 1, 1), firstIncompleteStep(values, today) ?? 8);
    return { values, step };
  } catch {
    return null;
  }
}

type Choice = { value: string; label: string; photo?: string; icon?: ReactNode; description?: string; disabled?: boolean };

function PlannerIcon({ icon, className }: { icon: ReactNode; className: string }) {
  return <span className={className} aria-hidden="true">
    {typeof icon === 'string' ? <img src={'/media/' + icon} width="24" height="24" alt="" />
      : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" focusable="false">
        {icon}
      </svg>}
  </span>;
}

function Choices({ legend, name, choices, selected, onChange, multiple = false, layout = 'pills', hideLegend = false }: {
  legend: string; name: string; choices: readonly Choice[]; selected: string | readonly string[];
  onChange: (value: string) => void; multiple?: boolean; layout?: 'pills' | 'photos' | 'details'; hideLegend?: boolean;
}) {
  return (
    <fieldset className={styles.fieldset}>
      <legend className={hideLegend ? styles.srOnly : undefined}>{legend}</legend>
      <div className={styles[layout]}>
        {choices.map(choice => (
          <label key={choice.value} className={styles.choice}>
            <input type={multiple ? 'checkbox' : 'radio'} name={name} value={choice.value} disabled={choice.disabled}
              checked={typeof selected === 'string' ? selected === choice.value : selected.includes(choice.value)}
              onChange={() => onChange(choice.value)} />
            {choice.photo && <span className={styles.photo}>
              <img {...photoSources(choice.photo.replace('/media/', ''), '(max-width: 680px) calc(50vw - 1.5rem), min(calc(24vw - .625rem), 15.25rem)')}
                alt="" loading="lazy" />
            </span>}
            {choice.icon && <PlannerIcon icon={choice.icon} className={styles.choiceIcon} />}
            <span className={styles.choiceLabel}>{choice.label}</span>
            {choice.description && <span className={styles.choiceDescription}>{choice.description}</span>}
            {layout !== 'pills' && <span className={styles.tick} aria-hidden="true">✓</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const labeled = (values: readonly string[]): Choice[] => values.map(value => ({ value, label: value }));

export function TripPlanner() {
  const [values, setValues] = useState(emptyPreferences);
  const [step, setStep] = useState(1);
  const [contact, setContact] = useState(contactDefaults);
  const [today, setToday] = useState('');
  const [error, setError] = useState('');
  const [draftMessage, setDraftMessage] = useState('');
  const [automatic, setAutomatic] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);
  const sending = useRef(false);
  const summary = tripSummary(values);
  const currentYear = Number(today.slice(0, 4));
  const showCounters = values.party === 'family' || values.party === 'group';
  const phoneCountry = phoneCountries.find(option => option.code === (contact.phoneCountry || contact.country));

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const date = localDate();
      const draft = restoreDraft(date);
      if (draft) {
        setValues(draft.values);
        setStep(draft.step);
      }
      setToday(date);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!today || sent) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({ values, step }));
    } catch {
      // The planner still works without browser storage.
    }
  }, [values, step, today, sent]);

  useEffect(() => {
    if (step !== 8 || automatic !== null) return;
    fetch('/api/enquiry/', { cache: 'no-store', signal: AbortSignal.timeout(6000) })
      .then(response => response.ok ? response.json() : null)
      .then(config => setAutomatic(config?.enabled === true))
      .catch(() => setAutomatic(false));
  }, [step, automatic]);

  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setValues(previous => ({ ...previous, [key]: value }));
    setError('');
  }

  function updateContact(key: keyof typeof contactDefaults, value: string) {
    setContact(previous => ({ ...previous, [key]: value }));
    setError('');
  }

  function splitInternationalPhone() {
    const value = contact.phone.trim();
    if (!value.startsWith('+')) return;
    const number = parsePlannerPhone(value);
    if (!number?.country) return;
    const { country, nationalNumber } = number;
    setContact(previous => ({ ...previous, phoneCountry: country, phone: nationalNumber }));
  }

  // Focus after React switches steps, before a visitor can start typing into the new field.
  useLayoutEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [step, draftMessage, sent]);

  function goTo(nextStep: number) {
    focusNext.current = true;
    setStep(nextStep);
    setError('');
  }

  function selectExperience(trip: Experience) {
    const trips = values.trips.includes(trip) ? values.trips.filter(value => value !== trip) : [...values.trips, trip];
    const durations = Object.fromEntries(Object.entries(values.durations).filter(([key]) => trips.includes(key as Experience)));
    setValues(previous => ({
      ...previous, trips, durations, budget: listBudgets(trips).includes(previous.budget) ? previous.budget : '',
    }));
  }

  function selectParty(party: string) {
    setValues(previous => {
      if (party === 'solo' || party === 'partner') return { ...previous, party, adults: party === 'solo' ? 1 : 2, teenagers: 0, children: 0 };
      return { ...previous, party, adults: Math.max(2, previous.adults) };
    });
  }

  function selectDateMode(dateMode: string) {
    const month = Number(dateMode) === currentYear && values.month < Number(today.slice(5, 7)) ? 0 : values.month;
    setValues(previous => ({ ...previous, dateMode, month }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!today || sending.current || !validStep(step, values, today)) return;
    if (step < 8) {
      goTo(step + 1);
      return;
    }
    const incomplete = firstIncompleteStep(values, today);
    if (incomplete) {
      goTo(incomplete);
      return;
    }

    const firstName = contact.firstName.trim();
    const country = countries.find(option => option.code === contact.country);
    const phone = contact.phone.trim();
    const number = phone ? parsePlannerPhone(phone, phoneCountry?.code)?.number : undefined;
    if (!firstName) {
      setError('Enter your first name.');
      return;
    }
    if (!country) {
      setError('Select your country of residence.');
      return;
    }
    if ((phone || contact.method !== 'Email') && !number) {
      setError('Choose a country calling code and enter a valid phone number.');
      return;
    }

    const message = [
      'Trip planner request', ...summary.map(row => `${row.label}: ${row.value}`),
      `Country of residence: ${country.name}`, `Preferred contact: ${contact.method}`, number && `Phone: ${number}`,
    ].filter(Boolean).join('\n');
    const form = new FormData(event.currentTarget);
    const website = String(form.get('company') ?? '');
    if (website || automatic === null) return;
    const body = { trip, guest: firstName, email: contact.email.trim(), plans: message, website };
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (!automatic || submitter?.getAttribute('value') === 'draft') {
      focusNext.current = true;
      setDraftMessage([message, firstName, body.email].join('\n'));
      return;
    }

    sending.current = true;
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/enquiry/', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(16000),
      });
      if (response.status === 429) {
        setError('Too many attempts. Wait ten minutes or prepare an email draft.');
        return;
      }
      if (response.status === 400) {
        setError('Please check your name, email and travel details.');
        return;
      }
      if (response.status !== 202 || (await response.json()).code !== 'accepted') throw Error();
      focusNext.current = true;
      setSent(true);
      try { sessionStorage.removeItem(draftKey); } catch { /* Storage is optional. */ }
    } catch {
      setError('We couldn’t confirm your request. Try again or prepare an email draft.');
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  async function downloadSummary() {
    setDownloading(true);
    setDownloadError('');
    try {
      const { downloadTripSummary } = await import('./trip-summary-pdf');
      await downloadTripSummary(summary);
    } catch {
      setDownloadError('The PDF could not be downloaded. Please try again.');
    } finally {
      setDownloading(false);
    }
  }

  function renderStep() {
    switch (step) {
      case 1: return <>
        <p className={styles.intro}>Choose one experience or combine a few.</p>
        <Choices name="experiences" legend="Experiences" hideLegend layout="photos" multiple selected={values.trips}
          choices={Object.entries(experiences).map(([value, option]) => ({ value, ...option }))}
          onChange={value => selectExperience(value as Experience)} />
      </>;
      case 2: return <>
        <Choices name="party" legend="Travel companions" hideLegend layout="photos" selected={values.party} choices={parties} onChange={selectParty} />
        {showCounters && <fieldset className={styles.fieldset}>
          <legend>How many people are travelling?</legend>
          <div className={styles.counters}>
            {([['adults', 'Adults', '18 and over', 1], ['teenagers', 'Teenagers', '12–17 years', 0], ['children', 'Children', 'Under 12', 0]] as const)
              .map(([name, label, age, min]) => (
                <div key={name} className={styles.counter}>
                  <span><strong>{label}</strong><small>{age}</small></span>
                  <div>
                    <button type="button" aria-label={`Remove ${label.toLowerCase()}`} disabled={values[name] <= min} onClick={() => update(name, values[name] - 1)}>−</button>
                    <output aria-label={label}>{values[name]}</output>
                    <button type="button" aria-label={`Add ${label.toLowerCase()}`} disabled={values[name] >= 99} onClick={() => update(name, values[name] + 1)}>+</button>
                  </div>
                </div>
              ))}
          </div>
        </fieldset>}
      </>;
      case 3: return <>
        <Choices name="dateMode" legend="Travel date options" hideLegend selected={values.dateMode} onChange={selectDateMode}
          choices={[
            { value: 'specific', label: 'Specific dates', icon: calendarIcon },
            ...labeled([0, 1, 2].map(offset => String(currentYear + offset))),
            { value: 'flexible', label: 'I’m flexible', icon: <path d="M5 7h14m-4-4 4 4-4 4m4 6H5m4-4-4 4 4 4" /> },
          ]} />
        {values.dateMode === 'specific' && <>
          <div className={styles.fields}>
            <label>Trip start<input type="date" value={values.start} min={today} required onChange={event => update('start', event.target.value)} /></label>
            <label>Trip end<input type="date" value={values.end} min={values.start || today} required onChange={event => update('end', event.target.value)} /></label>
          </div>
          <Choices name="flexibility" legend="How flexible are your dates?" selected={values.flexibility} onChange={value => update('flexibility', value)} choices={labeled(dateFlexOptions)} />
        </>}
        {/^[0-9]{4}$/.test(values.dateMode) && <Choices name="month" legend="Select a month" selected={String(values.month)} onChange={value => update('month', Number(value))}
          choices={monthNames.map((label, index) => ({ label, value: String(index + 1), disabled: Number(values.dateMode) === currentYear && index + 1 < Number(today.slice(5, 7)) }))} />}
      </>;
      case 4: return values.trips.map(trip => (
        <Choices key={trip} name={`duration-${trip}`} legend={experiences[trip].label} layout="details" selected={values.durations[trip] || ''}
          choices={durationOptions[trip].map(([value, description], index) => ({ value, label: value, description, icon: durationIcons[index] }))}
          onChange={value => update('durations', { ...values.durations, [trip]: value })} />
      ));
      case 5: return <>
        {needsAccommodation(values.trips) && <Choices name="accommodation" legend="What kind of accommodation do you prefer?" layout="details"
          choices={accommodations.map(([value, description]) => ({ value, label: value, description, icon: accommodationIcons[value] }))}
          selected={values.accommodation} onChange={value => update('accommodation', value)} />}
        {values.trips.includes('kilimanjaro') && <Choices name="climb" legend="Would you prefer a group or private climb?"
          choices={climbChoices.map(value => ({ value, label: value, icon: climbIcons[value] }))}
          selected={values.climb} onChange={value => update('climb', value)} />}
      </>;
      case 6: return <>
        <p className={styles.intro}>An estimate in US dollars is enough. Please exclude international flights.</p>
        <Choices name="budget" legend="Budget in US dollars" hideLegend choices={labeled(listBudgets(values.trips))}
          selected={values.budget} onChange={value => update('budget', value)} />
      </>;
      case 7: return <label className={styles.notes}>Your ideas <span>(optional)</span>
        <textarea value={values.notes} maxLength={2000} onChange={event => update('notes', event.target.value)}
          placeholder="A special occasion, a place you want to see, or a pace that suits you." />
      </label>;
      case 8: return <>
        <fieldset className={styles.fieldset}>
          <legend>Your contact details</legend>
          <div className={styles.fields}>
            <label>First name<input required maxLength={80} autoComplete="given-name" value={contact.firstName} onChange={event => updateContact('firstName', event.target.value)} /></label>
            <label>Country of residence
              <select required autoComplete="country" value={contact.country} onChange={event => updateContact('country', event.target.value)}>
                <option value="" disabled>Select your country</option>
                {countries.map(({ code, name, flag }) => <option key={code} value={code}>{name} {flag}</option>)}
              </select>
            </label>
            <label>Email address<input required type="email" maxLength={180} autoComplete="email" value={contact.email} onChange={event => updateContact('email', event.target.value)} /></label>
            <div className={styles.phoneField}>
              <label htmlFor="planner-phone">Phone number{contact.method === 'Email' && ' (optional)'}</label>
              <div className={styles.phoneControls}>
                <PhoneCountryPicker value={phoneCountry} onChange={country => updateContact('phoneCountry', country)} />
                <input id="planner-phone" type="tel" autoComplete="tel-national" required={contact.method !== 'Email'} maxLength={30}
                  placeholder="Phone number" value={contact.phone} onChange={event => updateContact('phone', event.target.value)} onBlur={splitInternationalPhone} />
              </div>
            </div>
          </div>
        </fieldset>
        <Choices name="method" legend="How should we get in touch?" selected={contact.method}
          choices={contactOptions.map(value => ({ value, label: value, icon: contactIcons[value] }))}
          onChange={method => updateContact('method', method)} />
      </>;
    }
  }

  if (sent || draftMessage) return (
    <section className={styles.planner}>
      <p className={styles.kicker}>{sent ? 'Request submitted' : 'Email draft ready'}</p>
      <h1 ref={heading} tabIndex={-1}>{sent ? 'Thank you, ' + contact.firstName.trim() + '!' : 'Your trip plan is ready'}</h1>
      <p className={styles.intro}>{sent
        ? 'Your request was accepted for delivery to NC Safaris. Our Arusha team will reply by ' + contact.method + '.'
        : 'Nothing has been sent yet. Open your draft in email or WhatsApp and send it to our team in Arusha.'}</p>
      <h2 className={styles.confirmationHeading}>Your trip at a glance</h2>
      <dl className={styles.summary}>
        {summary.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}
      </dl>
      <div className={styles.outcome}>
      {draftMessage && <>
        <button type="button" className={styles.secondary} onClick={() => { setDraftMessage(''); goTo(8); }}>Edit details</button>
        <a className={styles.primary} href={`mailto:${email}?subject=${encodeURIComponent(trip)}&body=${encodeURIComponent(draftMessage)}`}>Open email draft</a>
        <a className={styles.secondary} href={`${whatsappUrl}?text=${encodeURIComponent(draftMessage)}`}>Open WhatsApp</a>
      </>}
      <button type="button" className={`${styles.primary} ${styles.pdfDownload}`} onClick={downloadSummary} disabled={downloading}>
        {downloading ? 'Preparing your PDF…' : 'Download your trip summary'}
        <span className={styles.pdfBadge}>PDF</span>
      </button>
      </div>
      {downloadError && <p className={styles.error} role="alert">{downloadError}</p>}
    </section>
  );

  const { title: stepTitle, icon: stepIcon } = steps[step - 1];
  return (
    <section className={styles.planner} aria-label="Trip planner">
      <div className={styles.progressLabel}>
        <p className={styles.kicker}>Plan my safari</p>
        <p>Step {step} of {steps.length}</p>
      </div>
      <progress className={styles.progress} max={steps.length} value={step} aria-label="Trip planner progress" />
      <h1 ref={heading} className={styles.stepHeading} tabIndex={-1}>
        <PlannerIcon icon={stepIcon} className={styles.stepIcon} />
        <span>{stepTitle}</span>
      </h1>
      <form onSubmit={submit} aria-busy={pending}>
        <fieldset key={step} className={styles.formContents} disabled={pending}>
          {renderStep()}
          <label hidden>Company<input name="company" tabIndex={-1} autoComplete="off" /></label>
          {error && <div className={styles.error}>
            <p role="alert">{error}</p>
          </div>}
          {step === 8 && automatic === false && <p className={styles.help}>Review your trip, then send it using your email app or WhatsApp.</p>}
          <div className={styles.actions} data-paging={step < steps.length || undefined}>
            {step > 1 && <button type="button" className={styles.secondary} onClick={() => goTo(step - 1)}>Back</button>}
            <button type="submit" className={styles.primary} disabled={!today || !validStep(step, values, today) || (step === 8 && automatic === null)}>
              {pending ? 'Sending…' : step < 8 ? 'Next' : automatic === null ? 'Checking…' : automatic ? 'Send my trip request' : 'Prepare my draft'}
            </button>
            {step === 8 && automatic && <button type="submit" value="draft" className={styles.secondary}>Prepare email draft</button>}
          </div>
        </fieldset>
      </form>
      <p className={styles.help}>
        <span className={styles.contactPrompt}>Prefer to talk?</span>{' '}
        <span className={styles.contactOptions}>
          <a href={whatsappUrl}>Chat on WhatsApp</a><span className={styles.contactConnector}> or </span>
          <a href={`mailto:${email}`}>email our team</a><span className={styles.contactConnector}>.</span>
        </span>
      </p>
    </section>
  );
}
