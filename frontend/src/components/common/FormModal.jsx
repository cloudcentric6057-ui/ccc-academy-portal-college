import React, { useState } from 'react';
import Modal from './Modal.jsx';
import FormField from './FormField.jsx';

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
  const [invalidFields, setInvalidFields] = useState({});
  const [error, setError] = useState('');

  const handleChange = (name, val) => {
    setValues((prev) => ({ ...prev, [name]: val }));
    if (invalidFields[name]) {
      setInvalidFields((prev) => ({ ...prev, [name]: false }));
    }
  };

  const handleSubmit = async () => {
    setError('');
    const nextInvalid = {};
    let firstBad = null;
    const cleaned = {};

    fields.forEach((f) => {
      const raw = values[f.name];
      const v = f.type === 'file' ? raw : String(raw ?? '').trim();
      cleaned[f.name] = v;
      const missing = f.required && !v;
      const invalidEmail = f.type === 'email' && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
      const isBad = Boolean(missing || invalidEmail);
      nextInvalid[f.name] = isBad;
      if (!firstBad && missing) firstBad = { name: f.name, msg: `${f.label} is required.` };
      if (!firstBad && invalidEmail) firstBad = { name: f.name, msg: `Enter a valid email address for ${f.label}.` };
    });

    setInvalidFields(nextInvalid);
    if (firstBad) {
      setError(firstBad.msg);
      const el = document.getElementById(`f-${firstBad.name}`);
      if (el) el.focus();
      return;
    }

    const res = await onSubmit(cleaned);
    if (typeof res === 'string') {
      setError(res);
    } else if (res !== false) {
      onClose();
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
            invalid={Boolean(invalidFields[f.name])}
            onChange={handleChange}
            onFileChange={handleChange}
          />
        ))}
      </div>
    </Modal>
  );
}
