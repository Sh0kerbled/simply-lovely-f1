import type { ReactNode } from 'react'

/** Подписанный выпадающий список для выбора сезона, этапа, сессии, пилота. */
export function Pick({ label, value, onChange, options, disabled }: {
  label: ReactNode; value: string | number; onChange: (v: string) => void; options: [string | number, string][]; disabled?: boolean
}) {
  return (
    <label className="pick">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled || !options.length}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  )
}
