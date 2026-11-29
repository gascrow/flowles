/**
 * One toolbar look for every dashboard menu (Peta SOP, Pustaka Referensi, Discover & Preset): a
 * segmented pill on the left for tabs or filters, search and actions on the right, all 36px tall and
 * fully rounded.
 */
export const TOOLBAR = 'flex flex-wrap items-center justify-between gap-3';
export const TOOLBAR_RIGHT = 'flex flex-wrap items-center gap-2';
export const SEGMENT = 'flex items-center gap-1 rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-1 w-fit';
export const SEGMENT_BTN =
  'h-8 px-4 rounded-full text-sm font-medium aria-pressed:bg-neutral-900 aria-pressed:text-white dark:aria-pressed:bg-white dark:aria-pressed:text-neutral-900 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800';
export const SEARCH_WRAP = 'relative w-full sm:w-72';
export const SEARCH_INPUT =
  'w-full h-9 pl-9 pr-3 text-sm rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none focus:border-neutral-400';
export const SEARCH_ICON = 'absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400';
export const PRIMARY_BTN =
  'h-9 px-4 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-sm font-semibold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40';
export const GHOST_BTN =
  'h-9 px-4 rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm font-medium inline-flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-40';
export const ICON_BTN =
  'h-9 w-9 rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 inline-flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white';
