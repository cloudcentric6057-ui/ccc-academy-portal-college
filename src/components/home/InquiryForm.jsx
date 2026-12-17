import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Copy, Loader2, Mail } from 'lucide-react';
import { INQUIRY_FORM_OPTIONS } from '../../data/homepageData.js';
import { publicInquiryService } from '../../services/portal.service.js';
import SearchableSelect from '../common/SearchableSelect.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d\s\-()]{7,25}$/;

export default function InquiryForm({
  preselectedProgramme = '',
  preselectedTrack = '',
  preselectedInquiryType = '',
  focusSignal = 0,
}) {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    organization: '',
    inquiryType: preselectedInquiryType || INQUIRY_FORM_OPTIONS.inquiryTypes[0].value,
    interestedProgramme: preselectedProgramme || INQUIRY_FORM_OPTIONS.programmes[0].value,
    preferredTrack: preselectedTrack || INQUIRY_FORM_OPTIONS.tracks[0].value,
    message: '',
    website: '',
    captchaAnswer: '',
  });
  const [securityPolicy, setSecurityPolicy] = useState({ captchaEnabled: false, challenge: null });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submittedSummary, setSubmittedSummary] = useState(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const loadPolicy = () => {
    if (typeof publicInquiryService?.securityPolicy !== 'function') return;
    Promise.resolve(publicInquiryService.securityPolicy())
      .then((res) => {
        if (res && typeof res === 'object') {
          setSecurityPolicy({
            captchaEnabled: Boolean(res.captchaEnabled),
            challenge: res.challenge || null,
          });
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadPolicy();
  }, []);

  useEffect(() => {
    if (!preselectedProgramme && !preselectedTrack && !preselectedInquiryType) return;
    setForm((prev) => ({
      ...prev,
      ...(preselectedProgramme ? { interestedProgramme: preselectedProgramme } : {}),
      ...(preselectedTrack ? { preferredTrack: preselectedTrack } : {}),
      ...(preselectedInquiryType ? { inquiryType: preselectedInquiryType } : {}),
    }));
  }, [preselectedProgramme, preselectedTrack, preselectedInquiryType]);

  useEffect(() => {
    if (!focusSignal) return;
    const el = document.getElementById('inquiry-fullName');
    if (el) el.focus();
  }, [focusSignal]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (submitError) setSubmitError('');
  };

  const validate = () => {
    const next = {};
    if (!form.fullName.trim() || form.fullName.trim().length < 2) {
      next.fullName = 'Full Name is required (at least 2 characters).';
    }
    if (!form.email.trim() || !EMAIL_RE.test(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (!form.organization.trim()) {
      next.organization = 'University / Organization is required.';
    }
    if (form.phone.trim()) {
      const digitsCount = form.phone.replace(/\D/g, '').length;
      if (!PHONE_RE.test(form.phone.trim()) || digitsCount < 7) {
        next.phone = 'Please enter a valid phone number.';
      }
    }
    if (!form.inquiryType) {
      next.inquiryType = 'Please select an inquiry type.';
    }
    if (!form.preferredTrack) {
      next.preferredTrack = 'Please select a track of interest.';
    }
    if (securityPolicy.captchaEnabled && !form.captchaAnswer.trim()) {
      next.captchaAnswer = 'Please solve the verification challenge.';
    }
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitSuccess('');
    setSubmittedSummary(null);
    setCopiedSummary(false);
    setSubmitError('');

    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || 'Not provided',
      organization: form.organization.trim(),
      city: 'Pan-India',
      inquiryType: form.inquiryType,
      organizationType: form.inquiryType.includes('Student')
        ? 'Student / Individual'
        : form.inquiryType.includes('Corporate')
          ? 'Corporate'
          : 'University / College',
      interestedProgramme: form.interestedProgramme || INQUIRY_FORM_OPTIONS.programmes[0].value,
      preferredTrack: form.preferredTrack,
      message: form.message.trim(),
      ...(form.website ? { website: form.website } : {}),
      ...(securityPolicy.captchaEnabled && securityPolicy.challenge?.token
        ? {
            captchaToken: securityPolicy.challenge.token,
            captchaAnswer: form.captchaAnswer.trim(),
          }
        : {}),
    };

    setSubmitting(true);
    try {
      const res = await publicInquiryService.submit(payload);
      setSubmitSuccess(
        res?.message ||
          'Thank you! Your inquiry has been received by the CloudCentric Academy team.',
      );
      setSubmittedSummary(payload);
      setForm((prev) => ({
        ...prev,
        fullName: '',
        email: '',
        phone: '',
        organization: '',
        message: '',
        website: '',
        captchaAnswer: '',
      }));
      setErrors({});
      if (securityPolicy.captchaEnabled) loadPolicy();
    } catch (err) {
      setSubmitError(
        err?.message ||
          'Unable to submit your inquiry right now. Please try again or email academy@cccinfotech.com.',
      );
      if (securityPolicy.captchaEnabled) loadPolicy();
    } finally {
      setSubmitting(false);
    }
  };

  const buildSummaryText = (s) =>
    [
      `Full Name: ${s.fullName}`,
      `Email: ${s.email}`,
      `University / Organization: ${s.organization}`,
      s.phone && s.phone !== 'Not provided' ? `Phone: ${s.phone}` : null,
      `Enquiring As: ${s.inquiryType}`,
      `Track of Interest: ${s.preferredTrack}`,
      s.message ? `Cohort Size / Goals: ${s.message}` : null,
    ]
      .filter(Boolean)
      .join('\n');

  const mailtoHref = submittedSummary
    ? `mailto:academy@cccinfotech.com?subject=${encodeURIComponent(
        `CloudCentric Academy Inquiry — ${submittedSummary.preferredTrack}`,
      )}&body=${encodeURIComponent(buildSummaryText(submittedSummary))}`
    : '#';

  const handleCopySummary = async () => {
    if (!submittedSummary) return;
    const text = buildSummaryText(submittedSummary);
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedSummary(true);
      }
    } catch {
      setCopiedSummary(false);
    }
  };

  return (
    <div className="cc-form-card bg-white border border-[#dfe8ef] shadow-[0_14px_36px_rgba(14,24,36,0.08)]">
      <h3 className="text-[21px] font-extrabold text-[#141c24] tracking-tight">
        Send Us an Inquiry
      </h3>
      <p className="mt-1 text-[13.5px] text-[#4d5963]">
        Tell us about your campus or career track — we’ll share the syllabus and next steps.
      </p>

      {submitSuccess ? (
        <div
          role="status"
          className="mt-4 rounded-[14px] bg-[#e6f7f0] border border-[#0f8f5f]/25 px-4 py-3.5 text-[13px] text-[#0f8f5f] space-y-2.5"
        >
          <div className="flex items-start gap-2.5 font-bold">
            <CheckCircle2 size={17} className="shrink-0 mt-0.5" />
            <span>{submitSuccess}</span>
          </div>
          {submittedSummary ? (
            <div className="flex flex-wrap items-center gap-2 pl-6">
              <a
                href={mailtoHref}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-white border border-[#0f8f5f]/30 text-[#0f8f5f] text-[12px] font-bold no-underline hover:no-underline hover:bg-[#f0fbf6]"
              >
                <Mail size={13} />
                <span>Send via Email App</span>
              </a>
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-white border border-[#0f8f5f]/30 text-[#0f8f5f] text-[12px] font-bold hover:bg-[#f0fbf6] cursor-pointer"
              >
                <Copy size={13} />
                <span>{copiedSummary ? 'Copied Summary!' : 'Copy Inquiry Details'}</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {submitError ? (
        <div
          role="alert"
          className="mt-4 rounded-[14px] bg-[#fef2f2] border border-[#d92d20]/30 px-4 py-3 flex items-start gap-2.5 text-[13px] font-semibold text-[#b42318]"
        >
          <AlertCircle size={17} className="shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      ) : null}

      <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-[16px]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[16px]">
          <div>
            <label htmlFor="inquiry-fullName" className="block text-[12.5px] font-bold text-[#141c24] mb-1">
              Full Name <span className="text-[#d92d20]">*</span>
            </label>
            <input
              id="inquiry-fullName"
              name="fullName"
              type="text"
              placeholder="Your full name"
              value={form.fullName}
              onChange={(e) => setField('fullName', e.target.value)}
              aria-invalid={Boolean(errors.fullName)}
              className="cc-input"
            />
            {errors.fullName ? (
              <p className="mt-1 text-[12px] font-semibold text-[#d92d20]">{errors.fullName}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="inquiry-email" className="block text-[12.5px] font-bold text-[#141c24] mb-1">
              Email Address <span className="text-[#d92d20]">*</span>
            </label>
            <input
              id="inquiry-email"
              name="email"
              type="email"
              placeholder="name@institution.edu.in"
              value={form.email}
              onChange={(e) => setField('email', e.target.value)}
              aria-invalid={Boolean(errors.email)}
              className="cc-input"
            />
            {errors.email ? (
              <p className="mt-1 text-[12px] font-semibold text-[#d92d20]">{errors.email}</p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[16px]">
          <div>
            <label htmlFor="inquiry-organization" className="block text-[12.5px] font-bold text-[#141c24] mb-1">
              University / Organization <span className="text-[#d92d20]">*</span>
            </label>
            <input
              id="inquiry-organization"
              name="organization"
              type="text"
              placeholder="College or company name"
              value={form.organization}
              onChange={(e) => setField('organization', e.target.value)}
              aria-invalid={Boolean(errors.organization)}
              className="cc-input"
            />
            {errors.organization ? (
              <p className="mt-1 text-[12px] font-semibold text-[#d92d20]">{errors.organization}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="inquiry-phone" className="block text-[12.5px] font-bold text-[#141c24] mb-1">
              Phone Number
            </label>
            <input
              id="inquiry-phone"
              name="phone"
              type="tel"
              placeholder="+91 98XXX XXXXX"
              value={form.phone}
              onChange={(e) => setField('phone', e.target.value)}
              aria-invalid={Boolean(errors.phone)}
              className="cc-input"
            />
            {errors.phone ? (
              <p className="mt-1 text-[12px] font-semibold text-[#d92d20]">{errors.phone}</p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[16px]">
          <div>
            <label htmlFor="inquiry-inquiryType" className="block text-[12.5px] font-bold text-[#141c24] mb-1">
              I am enquiring as
            </label>
            <SearchableSelect
              id="inquiry-inquiryType"
              name="inquiryType"
              className="cc-input"
              value={form.inquiryType}
              searchPlaceholder="Search inquiry type..."
              options={INQUIRY_FORM_OPTIONS.inquiryTypes}
              onChange={(e) => setField('inquiryType', e.target.value)}
            />
            {errors.inquiryType ? (
              <p className="mt-1 text-[12px] font-semibold text-[#d92d20]">{errors.inquiryType}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="inquiry-preferredTrack" className="block text-[12.5px] font-bold text-[#141c24] mb-1">
              Track of Interest
            </label>
            <SearchableSelect
              id="inquiry-preferredTrack"
              name="preferredTrack"
              className="cc-input"
              value={form.preferredTrack}
              searchPlaceholder="Search technology track..."
              options={INQUIRY_FORM_OPTIONS.tracks}
              onChange={(e) => setField('preferredTrack', e.target.value)}
            />
            {errors.preferredTrack ? (
              <p className="mt-1 text-[12px] font-semibold text-[#d92d20]">
                {errors.preferredTrack}
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="inquiry-message" className="block text-[12.5px] font-bold text-[#141c24] mb-1">
            Cohort Size / Goals (Optional)
          </label>
          <textarea
            id="inquiry-message"
            name="message"
            rows={3}
            placeholder="Preferred semester timeline, estimated student count, or specific technologies..."
            value={form.message}
            onChange={(e) => setField('message', e.target.value)}
            className="cc-input"
          />
        </div>

        {/* Honeypot anti-bot field (hidden from human users) */}
        <input
          type="text"
          name="website"
          value={form.website}
          onChange={(e) => setField('website', e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />

        {securityPolicy.captchaEnabled && securityPolicy.challenge ? (
          <div>
            <label htmlFor="inquiry-captcha" className="block text-[12.5px] font-bold text-[#141c24] mb-1">
              Verification: {securityPolicy.challenge.question}{' '}
              <span className="text-[#d92d20]">*</span>
            </label>
            <input
              id="inquiry-captcha"
              name="captchaAnswer"
              type="text"
              inputMode="numeric"
              placeholder="Enter answer"
              value={form.captchaAnswer}
              onChange={(e) => setField('captchaAnswer', e.target.value)}
              aria-invalid={Boolean(errors.captchaAnswer)}
              className="cc-input"
            />
            {errors.captchaAnswer ? (
              <p className="mt-1 text-[12px] font-semibold text-[#d92d20]">
                {errors.captchaAnswer}
              </p>
            ) : null}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary btn-lg w-full disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              <span>Submitting Inquiry...</span>
            </>
          ) : (
            <>
              <span>Submit Inquiry</span>
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
