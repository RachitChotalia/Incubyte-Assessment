import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import { ChevronDownIcon, SearchIcon, SlidersIcon, XIcon } from '../../components/ui/Icons.jsx';
import { SNAPPY_SPRING } from '../../lib/motion.js';
import { getCategoryTheme } from './categoryTheme.js';
import {
  areEventFiltersActive,
  EVENT_CATEGORIES,
  formatCategoryLabel,
  getActiveFilterEntries,
  validateEventFilters,
} from './filterUtils.js';

const FIELD_INPUT_CLASS =
  'mt-1.5 block h-10 w-full rounded-lg border border-[rgba(243,239,230,0.18)] bg-[#0C0B0A] px-3 py-2 text-sm text-[#F3EFE6] placeholder:text-[#A19A8E]/70 transition-colors hover:border-[rgba(243,239,230,0.34)] focus:border-[#F09D2B] focus:outline-none focus:ring-2 focus:ring-[#F09D2B]/20';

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
    label: 'Min Price (₹)',
    type: 'text',
    inputMode: 'decimal',
    placeholder: '0.00',
  },
  {
    key: 'maxPrice',
    id: 'filter-max-price',
    label: 'Max Price (₹)',
    type: 'text',
    inputMode: 'decimal',
    placeholder: '500.00',
  },
];

/**
 * Precision dark-stone FOYER filter ribbon synchronized with URL search params,
 * spring active-filter chips, client-side sorting, and `/` keyboard ergonomics.
 */
export default function EventFilters({
  filters,
  hasActiveFilters,
  sortBy = 'date-asc',
  onSortChange,
  onApplyFilters,
  onClearFilters,
}) {
  const [draft, setDraft] = useState(filters);
  const [validationError, setValidationError] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(true);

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

  function applyNextFilters(nextFilters) {
    const errors = validateEventFilters(nextFilters);
    const messages = Object.values(errors);

    if (messages.length > 0) {
      setValidationError(messages[0]);
      return;
    }

    setValidationError('');
    onApplyFilters(nextFilters);
  }

  function handleSubmit(event) {
    event.preventDefault();
    applyNextFilters(draft);
  }

  function handleQuickCategory(nextCategory) {
    const updated = { ...draft, category: nextCategory };
    setDraft(updated);
    applyNextFilters(updated);
  }

  function handleRemoveChip(filterKey) {
    const next = { ...filters, [filterKey]: '' };
    setDraft(next);
    setValidationError('');
    if (!areEventFiltersActive(next)) {
      onClearFilters();
    } else {
      onApplyFilters(next);
    }
  }

  function handleClear() {
    setDraft(EMPTY_FILTERS);
    setValidationError('');
    onClearFilters();
  }

  const canClear = hasActiveFilters || areEventFiltersActive(draft);
  const activeChips = getActiveFilterEntries(filters);

  return (
    <div id="foyer-search" className="space-y-4">
      <div
        role="group"
        aria-label="Quick categories"
        className="flex items-center gap-2 overflow-x-auto pb-1"
      >
        <button
          type="button"
          aria-pressed={!filters.category}
          onClick={() => handleQuickCategory('')}
          className={`relative shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide transition-colors ${
            !filters.category
              ? 'text-[#0C0B0A]'
              : 'border border-[rgba(243,239,230,0.18)] bg-[#161412] text-[#C6C0B4] hover:border-[rgba(243,239,230,0.4)] hover:text-[#F3EFE6]'
          }`}
        >
          {!filters.category && (
            <motion.span
              layoutId="foyer-category-pill"
              transition={SNAPPY_SPRING}
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-[#F09D2B]"
            />
          )}
          <span className="relative z-10">All Stages</span>
        </button>

        {EVENT_CATEGORIES.map((category) => {
          const isSelected = filters.category === category;
          const theme = getCategoryTheme(category);
          const CategoryIcon = theme.Icon;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={isSelected}
              onClick={() => handleQuickCategory(category)}
              className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide transition-colors ${
                isSelected
                  ? 'text-[#0C0B0A]'
                  : 'border border-[rgba(243,239,230,0.18)] bg-[#161412] text-[#C6C0B4] hover:border-[rgba(243,239,230,0.4)] hover:text-[#F3EFE6]'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="foyer-category-pill"
                  transition={SNAPPY_SPRING}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-[#F09D2B]"
                />
              )}
              <CategoryIcon
                className={`relative z-10 h-3.5 w-3.5 ${
                  isSelected ? 'text-[#0C0B0A]' : theme.iconClass
                }`}
              />
              <span className="relative z-10">{formatCategoryLabel(category)}</span>
            </button>
          );
        })}
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        aria-label="Event search filters"
        className="space-y-4 rounded-2xl border border-[rgba(243,239,230,0.16)] bg-[rgba(22,20,18,0.92)] p-4 backdrop-blur-md sm:p-5"
      >
        {validationError && <Alert variant="error">{validationError}</Alert>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
          <div className="sm:col-span-2 lg:col-span-5">
            <label
              htmlFor="filter-q"
              className="font-mono-tabular block text-[11px] font-medium uppercase tracking-wider text-[#A19A8E]"
            >
              Search
            </label>
            <div className="relative mt-1.5">
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A19A8E]" />
              <input
                id="filter-q"
                type="search"
                placeholder="Search by event name, venue, or code..."
                value={draft.q}
                onChange={(e) => updateField('q', e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    if (draft.q) {
                      e.stopPropagation();
                      updateField('q', '');
                    } else {
                      e.currentTarget.blur();
                    }
                  }
                }}
                className="block h-10 w-full rounded-lg border border-[rgba(243,239,230,0.18)] bg-[#0C0B0A] pl-10 pr-12 py-2 text-sm text-[#F3EFE6] placeholder:text-[#A19A8E]/70 transition-colors hover:border-[rgba(243,239,230,0.34)] focus:border-[#F09D2B] focus:outline-none focus:ring-2 focus:ring-[#F09D2B]/20"
              />
              <kbd className="font-mono-tabular pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[rgba(243,239,230,0.16)] bg-[#161412] px-1.5 py-0.5 text-[10px] text-[#A19A8E] sm:inline-block">
                /
              </kbd>
            </div>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="filter-category"
              className="font-mono-tabular block text-[11px] font-medium uppercase tracking-wider text-[#A19A8E]"
            >
              Category
            </label>
            <select
              id="filter-category"
              value={draft.category}
              onChange={(e) => updateField('category', e.target.value)}
              className={FIELD_INPUT_CLASS}
            >
              <option value="">All Categories</option>
              {EVENT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {formatCategoryLabel(category)}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label
              htmlFor="filter-sort"
              className="font-mono-tabular block text-[11px] font-medium uppercase tracking-wider text-[#A19A8E]"
            >
              Sort
            </label>
            <select
              id="filter-sort"
              value={sortBy}
              onChange={(e) => onSortChange?.(e.target.value)}
              className={FIELD_INPUT_CLASS}
            >
              <option value="date-asc">Upcoming Soonest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="seats-desc">Most Seats Available</option>
            </select>
          </div>

          <div className="flex items-end justify-end lg:col-span-2">
            <button
              type="button"
              aria-expanded={showAdvanced}
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-[rgba(243,239,230,0.18)] bg-[#1F1C18] px-3 text-xs font-semibold text-[#F3EFE6] transition-colors hover:border-[rgba(243,239,230,0.38)]"
            >
              <SlidersIcon className="h-3.5 w-3.5 text-[#F09D2B]" />
              <span>{showAdvanced ? 'Hide filters' : 'More filters'}</span>
              <ChevronDownIcon
                className={`h-3.5 w-3.5 text-[#A19A8E] transition-transform duration-150 ${
                  showAdvanced ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-1 gap-3.5 rounded-xl border border-[rgba(243,239,230,0.10)] bg-[#0C0B0A]/65 p-4 sm:grid-cols-2 lg:grid-cols-5">
            {SECONDARY_FILTER_FIELDS.map((field) => (
              <div key={field.key}>
                <label
                  htmlFor={field.id}
                  className="font-mono-tabular block text-[11px] font-medium uppercase tracking-wider text-[#A19A8E]"
                >
                  {field.label}
                </label>
                <input
                  id={field.id}
                  type={field.type}
                  inputMode={field.inputMode}
                  placeholder={field.placeholder}
                  value={draft[field.key]}
                  onChange={(e) => updateField(field.key, e.target.value)}
                  className="mt-1.5 block h-9 w-full rounded-lg border border-[rgba(243,239,230,0.18)] bg-[#161412] px-3 py-1.5 text-sm text-[#F3EFE6] placeholder:text-[#A19A8E]/70 transition-colors hover:border-[rgba(243,239,230,0.34)] focus:border-[#F09D2B] focus:outline-none focus:ring-2 focus:ring-[#F09D2B]/20"
                />
              </div>
            ))}
          </div>
        )}

        {activeChips.length > 0 && (
          <ul
            aria-label="Active filters"
            className="flex flex-wrap items-center gap-2 border-t border-[rgba(243,239,230,0.10)] pt-3"
          >
            <AnimatePresence initial={false}>
              {activeChips.map((chip) => (
                <motion.li
                  key={chip.key}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.88 }}
                  transition={SNAPPY_SPRING}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#F09D2B]/35 bg-[#F09D2B]/12 py-1 pl-3 pr-1.5 text-xs text-[#F7B14A]"
                >
                  <span className="font-mono-tabular">
                    {chip.label}: {chip.display}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${chip.ariaTarget}`}
                    onClick={() => handleRemoveChip(chip.key)}
                    className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[#F7B14A] transition-colors hover:bg-[#F09D2B] hover:text-[#0C0B0A]"
                  >
                    <XIcon className="h-3 w-3" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(243,239,230,0.10)] pt-3">
          <p className="font-mono-tabular text-[11px] text-[#A19A8E]">
            Press <span className="text-[#F3EFE6]">/</span> to search &middot;{' '}
            <span className="text-[#F3EFE6]">Esc</span> to clear input
          </p>
          <div className="flex flex-wrap items-center gap-2">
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
        </div>
      </form>
    </div>
  );
}
