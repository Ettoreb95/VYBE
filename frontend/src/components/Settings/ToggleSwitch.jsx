import React from 'react';
import PropTypes from 'prop-types';

const ToggleSwitch = ({ checked, onChange, label, description }) => (
  <div className="flex items-center justify-between py-4 border-b border-[var(--border-subtle)] last:border-0">
    <div className="pr-4">
      <h3 className="text-sm font-medium text-[var(--text-primary)]">{label}</h3>
      {description && <p className="text-xs text-[var(--text-secondary)]">{description}</p>}
    </div>
    <button
      type="button"
      className={`${
        checked ? 'bg-[var(--accent)]' : 'bg-[var(--bg-elevated)]'
      } relative inline-flex flex-shrink-0 h-6 w-11 border-2 border-transparent rounded-full cursor-pointer transition-colors ease-in-out duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)]`}
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      <span
        aria-hidden="true"
        className={`${
          checked ? 'translate-x-5' : 'translate-x-0'
        } pointer-events-none inline-block h-5 w-5 rounded-full bg-[var(--text-primary)] shadow transform ring-0 transition ease-in-out duration-200`}
      />
    </button>
  </div>
);

export default ToggleSwitch;

ToggleSwitch.propTypes = {
  checked: PropTypes.bool,
  description: PropTypes.any,
  label: PropTypes.string,
  onChange: PropTypes.func,
};
