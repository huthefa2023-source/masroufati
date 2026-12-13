import { useState, useRef } from 'react';

export default function EditableDropdown({ label, value, onChange, options, placeholder, required }) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);

  const filtered = options.filter((opt) =>
    opt.toLowerCase().includes((value || '').toLowerCase())
  );

  return (
    <div className="combobox-wrapper">
      <label>{label}</label>
      <div className="combobox-input-box">
        <input
          ref={inputRef}
          type="text"
          value={value}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          required={required}
        />
        <button
          type="button"
          className="combobox-arrow"
          onMouseDown={(e) => {
            e.preventDefault();
            setOpen((prev) => !prev);
            inputRef.current?.focus();
          }}
          aria-label="فتح القائمة"
        >
          ▾
        </button>
      </div>

      {open && (
        <ul className="combobox-list">
          {filtered.map((item, idx) => (
            <li
              key={idx}
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(item);
                setOpen(false);
              }}
            >
              {item}
            </li>
          ))}
          <li
            className="combobox-other"
            onMouseDown={(e) => {
              e.preventDefault();
              onChange('');
              setOpen(false);
              setTimeout(() => inputRef.current?.focus(), 0);
            }}
          >
            أخرى (اكتب قيمة جديدة في الحقل...)
          </li>
        </ul>
      )}
    </div>
  );
}
