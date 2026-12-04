import React, { useState, useRef } from 'react';
import Modal from './Modal.jsx';
import FormField from './FormField.jsx';
import { extractSubmissionErrors, validateField } from '../../utils/formValidators.js';

export default function FormModal({
  title,
  fields,
  submitLabel = 'Save',
  wide = false,
  intro = null,
  onSubmit,
  onClose,
}) {
  const [values, setValues] = useState(() => {
    const init = {};
    fields.forEach((f) => {
      if (f.type === 'file') {
        init[f.name] = null;
      } else if (f.value !== undefined && f.value !== null) {
        init[f.name] = String(f.value);
      } else if (f.type === 'select' && f.options?.length) {
        init[f.name] = String(f.options[0].value);
      } else {
        init[f.name] = '';
      }
    });
    return init;
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [error, setError] = useState('');
  const submittingRef = useRef(false);

  const runFieldValidation = (field, rawVal, nextValues) => {
    if (!field) return '';
    return validateField(field, rawVal, nextValues);
  };

  const handleChange = (name, val) => {
    const nextValues = { ...values, [name]: val };
    setValues(nextValues);
    setFieldErrors((prev) => {
      const nextErrs = { ...prev };
      fields.forEach((f) => {
        if (f.name === name && (touched[name] || prev[name])) {
          nextErrs[f.name] = runFieldValidation(f, val, nextValues);
        } else if (
          f.name !== name &&
          (f.validateWhenEmpty || f.dependsOn === name) &&
          (touched[f.name] || prev[f.name] || nextValues[f.name])
        ) {
          nextErrs[f.name] = runFieldValidation(f, nextValues[f.name], nextValues);
        }
      });
      return nextErrs;
    });
    if (error) setError('');
  };

  const handleBlur = (name) => {
    setTouched((prev) => ({ ...prev, [name]: true }));
    const field = fields.find((f) => f.name === name);
    if (field) {
      const msg = runFieldValidation(field, values[name], values);
      setFieldErrors((prev) => ({ ...prev, [name]: msg }));
    }
  };

  const handleSubmit = async () => {
    if (submittingRef.current) return;
    setError('');
    const nextErrors = {};
    const nextTouched = {};
    let firstBad = null;
    const cleaned = {};

    fields.forEach((f) => {
      nextTouched[f.name] = true;
      const raw = values[f.name];
      cleaned[f.name] = f.type === 'file' ? raw : f.type === 'password' ? String(raw ?? '') : String(raw ?? '').trim();
    });

    fields.forEach((f) => {
      const msg = runFieldValidation(f, values[f.name], cleaned);
      if (msg) {
        nextErrors[f.name] = msg;
        if (!firstBad) firstBad = { name: f.name, msg };
      }
    });

    setTouched(nextTouched);
    setFieldErrors(nextErrors);

    if (firstBad) {
      const el = document.getElementById(`f-${firstBad.name}`);
      if (el) el.focus();
      return;
    }

    submittingRef.current = true;
    try {
      const res = await onSubmit(cleaned);
      const parsed = extractSubmissionErrors(res);
      if (parsed) {
        if (Object.keys(parsed.fieldErrors).length > 0) {
          setFieldErrors((prev) => ({ ...prev, ...parsed.fieldErrors }));
          const firstServerField = Object.keys(parsed.fieldErrors)[0];
          const el = document.getElementById(`f-${firstServerField}`);
          if (el) el.focus();
        } else if (parsed.message) {
          setError(parsed.message);
        }
        return false;
      }
      if (res !== false) {
        onClose();
      }
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <Modal
      title={title}
      wide={wide}
      isForm
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
      actions={[{ label: submitLabel, primary: true }]}
    >
      {intro}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        {fields.map((f) => (
          <FormField
            key={f.name}
            {...f}
            value={values[f.name]}
            error={fieldErrors[f.name] || ''}
            invalid={Boolean(fieldErrors[f.name])}
            onChange={handleChange}
            onBlur={handleBlur}
            onFileChange={handleChange}
          />
        ))}
      </div>
    </Modal>
  );
}
