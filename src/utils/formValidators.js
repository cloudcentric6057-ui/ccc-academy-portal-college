export const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const CODE_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/;
export const PERSON_NAME_REGEX = /^[\p{L}\p{M}][\p{L}\p{M}\s.'-]{1,119}$/u;
export const SF_ORG_ID_REGEX = /^00D[A-Za-z0-9]{12}(?:[A-Za-z0-9]{3})?$/;
export const SF_USER_ID_REGEX = /^005[A-Za-z0-9]{12}(?:[A-Za-z0-9]{3})?$/;
export const API_VERSION_REGEX = /^v?\d+\.\d+$/;

export function isValidPhone(val) {
  const s = String(val || '').trim();
  if (!s || !/^[+\d()\s.-]+$/.test(s)) return false;
  const digits = s.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function isValidUrl(val, requireHttps = false) {
  try {
    const u = new URL(String(val || '').trim());
    if (requireHttps) return u.protocol === 'https:' && Boolean(u.hostname);
    return (u.protocol === 'https:' || u.protocol === 'http:') && Boolean(u.hostname);
  } catch {
    return false;
  }
}

export const validators = {
  personName: (label = 'Name') => (val) => {
    if (!val) return '';
    return PERSON_NAME_REGEX.test(val)
      ? ''
      : `Please enter a valid ${label} (at least 2 alphabetic characters, e.g. Rahul Sharma).`;
  },
  email: () => (val) => {
    if (!val) return '';
    return EMAIL_REGEX.test(val) ? '' : 'Please enter a valid email address.';
  },
  phone: () => (val) => {
    if (!val) return '';
    return isValidPhone(val) ? '' : 'Please enter a valid mobile number (e.g. +91 9876543210).';
  },
  code: (label = 'Code', example = 'COEP001') => (val) => {
    if (!val) return '';
    return CODE_REGEX.test(val)
      ? ''
      : `${label} must be 2–32 alphanumeric characters (letters, numbers, hyphens, underscores, e.g. ${example}).`;
  },
  sfUsername: () => (val) => {
    if (!val) return '';
    return EMAIL_REGEX.test(val)
      ? ''
      : 'Please enter a valid Salesforce username (e.g. student@example.com).';
  },
  sfOrgId: () => (val) => {
    if (!val) return '';
    return SF_ORG_ID_REGEX.test(val)
      ? ''
      : 'Please enter a valid 15- or 18-character Salesforce Organization ID starting with 00D (e.g. 00DXXXXXXXXXXXX).';
  },
  sfUserId: () => (val) => {
    if (!val) return '';
    return SF_USER_ID_REGEX.test(val)
      ? ''
      : 'Please enter a valid 15- or 18-character Salesforce User ID starting with 005.';
  },
  httpsUrl: () => (val) => {
    if (!val) return '';
    return isValidUrl(val, true)
      ? ''
      : 'Please enter a valid HTTPS URL (e.g. https://example.sandbox.my.salesforce.com).';
  },
  webUrl: () => (val) => {
    if (!val) return '';
    return isValidUrl(val, false)
      ? ''
      : 'Please enter a valid URL starting with https:// or http://.';
  },
  apiVersion: () => (val) => {
    if (!val) return '';
    return API_VERSION_REGEX.test(val) ? '' : 'Please enter a valid Salesforce API version (e.g. v66.0).';
  },
  password: () => (val) => {
    if (!val) return '';
    if (val.length < 8 || !/[A-Za-z]/.test(val) || !/\d/.test(val)) {
      return 'Password must be at least 8 characters and include both letters and numbers.';
    }
    return '';
  },
  complexPassword: () => (val) => {
    if (!val) return '';
    if (
      val.length < 8 ||
      val.length > 128 ||
      !/[A-Z]/.test(val) ||
      !/[a-z]/.test(val) ||
      !/\d/.test(val) ||
      !/[^A-Za-z0-9\s]/.test(val)
    ) {
      return 'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character.';
    }
    return '';
  },
  confirmPassword: (passwordField = 'password', label = 'Confirm Password') => (val, all) => {
    const target = String(all?.[passwordField] ?? '');
    if (target && !String(val ?? '').trim()) {
      return `Please confirm your ${label.toLowerCase().replace(/^confirm\s+/, '') || 'password'}.`;
    }
    if (val && val !== target) {
      return 'Passwords do not match.';
    }
    return '';
  },
  positiveInt: (label = 'Value') => (val) => {
    if (!val) return '';
    const n = Number(val);
    return Number.isInteger(n) && n >= 1 ? '' : `${label} must be a whole number greater than 0.`;
  },
  date: (label = 'Date') => (val) => {
    if (!val) return '';
    return Number.isNaN(new Date(val).getTime()) ? `Please enter a valid ${label}.` : '';
  },
  dateOnOrAfter: (startField, startLabel = 'Start Date') => (val, all) => {
    if (!val) return '';
    const end = new Date(val);
    if (Number.isNaN(end.getTime())) return 'Please enter a valid date.';
    const startRaw = all?.[startField];
    if (!startRaw) return '';
    const start = new Date(startRaw);
    if (!Number.isNaN(start.getTime()) && end.getTime() < start.getTime()) {
      return `End Date cannot be earlier than ${startLabel}.`;
    }
    return '';
  },
  minLength: (min, label) => (val) => {
    if (!val) return '';
    return String(val).trim().length >= min ? '' : `${label || 'This field'} must be at least ${min} characters.`;
  },
  jsonObject: () => (val) => {
    if (!val) return '';
    try {
      const parsed = JSON.parse(val);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return 'Policy value must be a valid JSON object ({ ... }).';
      }
      return '';
    } catch {
      return 'Please enter valid JSON syntax.';
    }
  },
  fileExtensions: (extensions = ['.json']) => (file) => {
    if (!file) return '';
    const name = String(file.name || '').toLowerCase();
    const ok = extensions.some((ext) => name.endsWith(ext));
    return ok ? '' : `Please upload a valid file (${extensions.join(', ')}).`;
  },
};

export function validateField(field, rawValue, allValues = {}) {
  const isFile = field.type === 'file';
  const cleaned = isFile ? rawValue : String(rawValue ?? '').trim();

  if (field.required && !cleaned) {
    return field.requiredMessage || (field.type === 'select' ? `Please select ${field.label.replace(/^\d+\.\s*/, '')}.` : `${field.label} is required.`);
  }

  if (!cleaned && !field.validateWhenEmpty) return '';

  if (field.type === 'email' && cleaned && !EMAIL_REGEX.test(cleaned)) {
    return 'Please enter a valid email address.';
  }

  if (field.type === 'date' && cleaned && Number.isNaN(new Date(cleaned).getTime())) {
    return 'Please enter a valid date.';
  }

  if (typeof field.validate === 'function') {
    const customMsg = field.validate(field.type === 'password' ? String(rawValue ?? '') : cleaned, allValues);
    if (customMsg) return customMsg;
  }

  return '';
}

export function extractSubmissionErrors(resOrErr) {
  if (!resOrErr) return null;
  if (typeof resOrErr === 'string') {
    return { message: resOrErr, fieldErrors: {} };
  }
  if (typeof resOrErr === 'object') {
    const fieldErrors = resOrErr.fieldErrors && typeof resOrErr.fieldErrors === 'object' ? { ...resOrErr.fieldErrors } : {};
    const msg = resOrErr.message || '';
    return { message: msg, fieldErrors };
  }
  return null;
}
