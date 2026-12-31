import React from 'react';

export interface TabItem {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ items, value, onChange, label, className = '' }) => {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const enabled = items.filter((item) => !item.disabled);
    if (!enabled.length) return;
    const current = Math.max(0, enabled.findIndex((item) => item.value === value));
    let next = current;
    if (event.key === 'ArrowRight') next = (current + 1) % enabled.length;
    else if (event.key === 'ArrowLeft') next = (current - 1 + enabled.length) % enabled.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = enabled.length - 1;
    else return;
    event.preventDefault();
    const nextValue = enabled[next].value;
    onChange(nextValue);
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-tab-value="${CSS.escape(nextValue)}"]`)?.focus();
  };

  return (
    <div className={['ds-tabs', className].filter(Boolean).join(' ')} role="tablist" aria-label={label} onKeyDown={handleKeyDown}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          data-tab-value={item.value}
          aria-selected={value === item.value}
          tabIndex={value === item.value ? 0 : -1}
          disabled={item.disabled}
          className="ds-tabs__tab"
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
};
