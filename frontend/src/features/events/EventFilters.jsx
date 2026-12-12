import { useEffect, useState } from 'react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import {
  areEventFiltersActive,
  EVENT_CATEGORIES,
  formatCategoryLabel,
  validateEventFilters,
} from './filterUtils.js';

const INPUT_CLASS =
  'mt-1 block h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200';

const EMPTY_FILTERS = {
  q: '',
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

const SECONDARY_FILTER_FIELDS = [
  { key: 'venue', id: 'filter-venue', label: 'Venue', type: 'text', placeholder: 'Any venue' },
  { key: 'startDate', id: 'filter-start-date', label: 'Start Date', type: 'date' },
  { key: 'endDate', id: 'filter-end-date', label: 'End Date', type: 'date' },
  {
    key: 'minPrice',
    id: 'filter-min-price',
    label: 'Min Price ($)',
    type: 'text',
    inputMode: 'decimal',
    placeholder: '0.00',
  },
  {
    key: 'maxPrice',
    id: 'filter-max-price',
    label: 'Max Price ($)',
    type: 'text',
    inputMode: 'decimal',
    placeholder: '500.00',
  },
];

/**
 * Search and multi-criteria filter bar synchronized with URL search params on submit/clear.
 */
export default function EventFilters({
  filters,
  hasActiveFilters,
  onApplyFilters,
  onClearFilters,
}) {
  const [draft, setDraft] = useState(filters);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    setDraft(filters);
    setValidationError('');
  }, [filters]);

  function updateField(field, value) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    if (validationError) {
      setValidationError('');
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const errors = validateEventFilters(draft);
    const messages = Object.values(errors);

    if (messages.length > 0) {
      setValidationError(messages[0]);
      return;
    }

    setValidationError('');
    onApplyFilters(draft);
  }

  function handleClear() {
    setDraft(EMPTY_FILTERS);
    setValidationError('');
    onClearFilters();
  }

  const canClear = hasActiveFilters || areEventFiltersActive(draft);

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-label="Event search filters"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
    >
      {validationError && <Alert variant="error">{validationError}</Alert>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label htmlFor="filter-q" className="block text-sm font-medium text-slate-700">
            Search
          </label>
          <input
            id="filter-q"
            type="search"
            placeholder="Search by event name, venue, or code..."
            value={draft.q}
            onChange={(e) => updateField('q', e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="filter-category" className="block text-sm font-medium text-slate-700">
            Category
          </label>
          <select
            id="filter-category"
            value={draft.category}
            onChange={(e) => updateField('category', e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="">All Categories</option>
            {EVENT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {formatCategoryLabel(category)}
              </option>
            ))}
          </select>
        </div>

        {SECONDARY_FILTER_FIELDS.map((field) => (
          <div key={field.key}>
            <label htmlFor={field.id} className="block text-sm font-medium text-slate-700">
              {field.label}
            </label>
            <input
              id={field.id}
              type={field.type}
              inputMode={field.inputMode}
              placeholder={field.placeholder}
              value={draft[field.key]}
              onChange={(e) => updateField(field.key, e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleClear}
          disabled={!canClear}
        >
          Clear Filters
        </Button>
        <Button type="submit" size="sm">
          Apply Filters
        </Button>
      </div>
    </form>
  );
}
