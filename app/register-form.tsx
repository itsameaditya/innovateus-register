'use client';

import { useId, useRef, useState } from 'react';
import type { Series } from '@/lib/series';
import {
  COUNTRY_OPTIONS,
  GOV_LEVEL_OPTIONS,
  GOV_ORG_OPTIONS,
  OUTSIDE_US,
  UNITED_STATES,
  US_STATES,
  isGovAffiliated,
} from '@/lib/options';
import {
  EMPTY_INPUT,
  validate,
  type FieldErrors,
  type RegistrationInput,
} from '@/lib/validate';

type Status = 'idle' | 'submitting' | 'success';

export default function RegisterForm({ series }: { series: Series[] }) {
  const [input, setInput] = useState<RegistrationInput>(EMPTY_INPUT);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<Status>('idle');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<RegistrationInput | null>(null);

  const errorSummary = useRef<HTMLDivElement>(null);
  const uid = useId();
  const fid = (name: string) => `${uid}-${name}`;

  function set<K extends keyof RegistrationInput>(key: K, value: RegistrationInput[K]) {
    setInput((prev) => {
      const next = { ...prev, [key]: value };
      // Clear dependent answers when their gating question changes, so a
      // stale value can never be submitted after the field is hidden.
      if (key === 'gov_org' && !isGovAffiliated(String(value))) next.gov_level = '';
      if (key === 'country') {
        if (value !== UNITED_STATES) next.state = '';
        if (value !== OUTSIDE_US) next.country_other = '';
      }
      return next;
    });
    // Only clear the error for the field being edited — don't wipe the whole
    // summary out from under the user mid-correction.
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  }

  function toggleSeries(zoomEventId: string) {
    const next = input.series_ids.includes(zoomEventId)
      ? input.series_ids.filter((id) => id !== zoomEventId)
      : [...input.series_ids, zoomEventId];
    set('series_ids', next);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const found = validate(input);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      // Move focus to the summary so keyboard and screen-reader users land on
      // the errors instead of being silently returned to the top of the form.
      requestAnimationFrame(() => errorSummary.current?.focus());
      return;
    }

    setStatus('submitting');
    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const payload = (await res.json()) as {
        ok: boolean;
        errors?: FieldErrors;
        message?: string;
      };

      if (!res.ok || !payload.ok) {
        if (payload.errors) {
          setErrors(payload.errors);
          requestAnimationFrame(() => errorSummary.current?.focus());
        } else {
          setFormError(payload.message ?? 'Something went wrong. Please try again.');
        }
        setStatus('idle');
        return;
      }

      setConfirmed(input);
      setStatus('success');
    } catch {
      setFormError('We could not reach the server. Check your connection and try again.');
      setStatus('idle');
    }
  }

  if (status === 'success' && confirmed) {
    const titles = series
      .filter((s) => confirmed.series_ids.includes(s.zoom_event_id))
      .map((s) => s.title);

    return (
      <div className="success" role="status" aria-live="polite">
        <span className="success-badge">Registration received</span>
        <h2>You&rsquo;re registered, {confirmed.first_name}.</h2>
        <p>
          We&rsquo;ve saved your registration for the following series, and sent a
          confirmation to <strong>{confirmed.email}</strong>:
        </p>
        <ul>
          {titles.map((title) => (
            <li key={title}>{title}</li>
          ))}
        </ul>
        <p>
          {confirmed.newsletter
            ? 'You’ve also opted in to the weekly newsletter — you can unsubscribe from any issue.'
            : 'You chose not to receive the weekly newsletter.'}
        </p>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setInput(EMPTY_INPUT);
            setErrors({});
            setConfirmed(null);
            setStatus('idle');
          }}
        >
          Register someone else
        </button>
      </div>
    );
  }

  const listedErrors = Object.entries(errors).filter(([, message]) => Boolean(message));
  const busy = status === 'submitting';

  return (
    <form className="form-card" onSubmit={onSubmit} noValidate>
      {/* Error summary, focusable so validation failures are announced. */}
      <div ref={errorSummary} tabIndex={-1}>
        {listedErrors.length > 0 && (
          <div className="alert alert-error" role="alert">
            <strong>Please fix the following before continuing:</strong>
            <ul>
              {listedErrors.map(([field, message]) => (
                <li key={field}>
                  <a href={`#${fid(field)}`}>{message}</a>
                </li>
              ))}
            </ul>
          </div>
        )}
        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}
      </div>

      {/* ------------------------------------------------ workshop series */}
      <fieldset aria-describedby={`${fid('series_ids')}-hint`}>
        <legend>Choose your workshop series</legend>
        <p className="section-hint" id={`${fid('series_ids')}-hint`}>
          Select all the series you&rsquo;d like to attend. Every InnovateUS
          session is free.
        </p>
        <div className="choice-list" id={fid('series_ids')}>
          {series.map((s) => (
            <label className="choice" key={s.zoom_event_id}>
              <input
                type="checkbox"
                name="series"
                value={s.zoom_event_id}
                checked={input.series_ids.includes(s.zoom_event_id)}
                onChange={() => toggleSeries(s.zoom_event_id)}
                aria-invalid={errors.series_ids ? true : undefined}
              />
              <span className="choice-text">{s.title}</span>
            </label>
          ))}
        </div>
        {errors.series_ids && <span className="error">{errors.series_ids}</span>}
      </fieldset>

      {/* -------------------------------------------------------- about you */}
      <fieldset>
        <legend>About you</legend>
        <p className="section-hint">
          We use this to send your session links and joining instructions.
        </p>

        <div className="grid-2">
          <div className="field">
            <label htmlFor={fid('first_name')}>
              First name<span className="required-mark">*</span>
            </label>
            <input
              id={fid('first_name')}
              name="first_name"
              type="text"
              autoComplete="given-name"
              value={input.first_name}
              onChange={(e) => set('first_name', e.target.value)}
              aria-invalid={errors.first_name ? true : undefined}
              aria-describedby={errors.first_name ? `${fid('first_name')}-err` : undefined}
              required
            />
            {errors.first_name && (
              <span className="error" id={`${fid('first_name')}-err`}>
                {errors.first_name}
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor={fid('last_name')}>
              Last name<span className="required-mark">*</span>
            </label>
            <input
              id={fid('last_name')}
              name="last_name"
              type="text"
              autoComplete="family-name"
              value={input.last_name}
              onChange={(e) => set('last_name', e.target.value)}
              aria-invalid={errors.last_name ? true : undefined}
              aria-describedby={errors.last_name ? `${fid('last_name')}-err` : undefined}
              required
            />
            {errors.last_name && (
              <span className="error" id={`${fid('last_name')}-err`}>
                {errors.last_name}
              </span>
            )}
          </div>
        </div>

        <div className="field">
          <label htmlFor={fid('email')}>
            Email address<span className="required-mark">*</span>
          </label>
          <input
            id={fid('email')}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={input.email}
            onChange={(e) => set('email', e.target.value)}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? `${fid('email')}-err` : undefined}
            required
          />
          {errors.email && (
            <span className="error" id={`${fid('email')}-err`}>
              {errors.email}
            </span>
          )}
        </div>
      </fieldset>

      {/* ------------------------------------------------------- your work */}
      <fieldset>
        <legend>Your work</legend>
        <p className="section-hint">
          InnovateUS is built for public professionals, so this helps us tailor
          the sessions.
        </p>

        <div className="field">
          <span className="field-label" id={fid('gov_org-label')}>
            Do you work for or support a government organization?
            <span className="required-mark">*</span>
          </span>
          {/* aria-invalid belongs on the group, not the individual radios —
              the role does not support it on the inputs themselves. */}
          <div
            className="choice-list"
            role="radiogroup"
            aria-labelledby={fid('gov_org-label')}
            aria-invalid={errors.gov_org ? true : undefined}
            aria-describedby={errors.gov_org ? `${fid('gov_org')}-err` : undefined}
            id={fid('gov_org')}
          >
            {GOV_ORG_OPTIONS.map((option) => (
              <label className="choice" key={option}>
                <input
                  type="radio"
                  name="gov_org"
                  value={option}
                  checked={input.gov_org === option}
                  onChange={() => set('gov_org', option)}
                />
                <span className="choice-text">{option}</span>
              </label>
            ))}
          </div>
          {errors.gov_org && (
            <span className="error" id={`${fid('gov_org')}-err`}>
              {errors.gov_org}
            </span>
          )}
        </div>

        {/* Only asked of "Yes" respondents — matches how every existing row
            in the collection is populated. */}
        {isGovAffiliated(input.gov_org) && (
          <div className="field">
            <label htmlFor={fid('gov_level')}>
              What level of government?<span className="required-mark">*</span>
            </label>
            <select
              id={fid('gov_level')}
              name="gov_level"
              value={input.gov_level}
              onChange={(e) => set('gov_level', e.target.value)}
              aria-invalid={errors.gov_level ? true : undefined}
              aria-describedby={errors.gov_level ? `${fid('gov_level')}-err` : undefined}
            >
              <option value="">Select a level…</option>
              {GOV_LEVEL_OPTIONS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
            {errors.gov_level && (
              <span className="error" id={`${fid('gov_level')}-err`}>
                {errors.gov_level}
              </span>
            )}
          </div>
        )}

        <div className="grid-2">
          <div className="field">
            <label htmlFor={fid('country')}>
              Where are you based?<span className="required-mark">*</span>
            </label>
            <select
              id={fid('country')}
              name="country"
              autoComplete="country-name"
              value={input.country}
              onChange={(e) => set('country', e.target.value)}
              aria-invalid={errors.country ? true : undefined}
              aria-describedby={errors.country ? `${fid('country')}-err` : undefined}
              required
            >
              <option value="">Select…</option>
              {COUNTRY_OPTIONS.map((country) => (
                <option key={country} value={country}>
                  {country}
                </option>
              ))}
            </select>
            {errors.country && (
              <span className="error" id={`${fid('country')}-err`}>
                {errors.country}
              </span>
            )}
          </div>

          {input.country === UNITED_STATES && (
            <div className="field">
              <label htmlFor={fid('state')}>
                State<span className="required-mark">*</span>
              </label>
              <select
                id={fid('state')}
                name="state"
                autoComplete="address-level1"
                value={input.state}
                onChange={(e) => set('state', e.target.value)}
                aria-invalid={errors.state ? true : undefined}
                aria-describedby={errors.state ? `${fid('state')}-err` : undefined}
              >
                <option value="">Select a state…</option>
                {US_STATES.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </select>
              {errors.state && (
                <span className="error" id={`${fid('state')}-err`}>
                  {errors.state}
                </span>
              )}
            </div>
          )}

          {input.country === OUTSIDE_US && (
            <div className="field">
              <label htmlFor={fid('country_other')}>
                Which country? <span className="optional-note">(optional)</span>
              </label>
              <input
                id={fid('country_other')}
                name="country_other"
                type="text"
                autoComplete="country-name"
                value={input.country_other}
                onChange={(e) => set('country_other', e.target.value)}
                aria-invalid={errors.country_other ? true : undefined}
                aria-describedby={
                  errors.country_other ? `${fid('country_other')}-err` : undefined
                }
              />
              {errors.country_other && (
                <span className="error" id={`${fid('country_other')}-err`}>
                  {errors.country_other}
                </span>
              )}
            </div>
          )}
        </div>
      </fieldset>

      {/* ------------------------------------- newsletter opt-in (new field) */}
      <fieldset>
        <legend>Stay in the loop</legend>
        <p className="section-hint">
          Optional, and separate from your workshop registration.
        </p>
        <label className="choice newsletter">
          <input
            type="checkbox"
            name="newsletter"
            checked={input.newsletter}
            onChange={(e) => set('newsletter', e.target.checked)}
          />
          <span className="choice-text">
            <span className="newsletter-title">
              Yes, send me the weekly InnovateUS newsletter
            </span>
            <span className="newsletter-hint">
              New workshops, practical AI resources and public-sector innovation
              stories, once a week. Unsubscribe any time.
            </span>
          </span>
        </label>
      </fieldset>

      {/* Honeypot: hidden from users, catches naive bots. Mirrors the
          `website` field the live InnovateUS form uses for the same purpose. */}
      <div className="visually-hidden" aria-hidden="true">
        <label htmlFor={fid('website')}>Website</label>
        <input
          id={fid('website')}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={input.website}
          onChange={(e) => set('website', e.target.value)}
        />
      </div>

      <div className="actions">
        <button type="submit" className="btn-primary" disabled={busy} aria-busy={busy}>
          {busy ? 'Registering…' : 'Complete registration'}
        </button>
        <p className="form-note">
          Fields marked <span className="required-mark">*</span> are required.
        </p>
      </div>
    </form>
  );
}
