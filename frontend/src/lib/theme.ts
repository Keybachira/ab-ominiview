export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'omniview-theme'

export function getTheme(): Theme {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function applyTheme(theme: Theme): Theme {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem(STORAGE_KEY, theme) } catch { /* storage may be blocked */ }
    window.dispatchEvent(new CustomEvent('omniview-theme', { detail: theme }))
  }
  return theme
}

export function initTheme(): Theme {
  if (typeof document === 'undefined') return 'light'
  // Light is the default. Only an explicit user choice switches to dark.
  let stored: string | null = null
  try { stored = localStorage.getItem(STORAGE_KEY) } catch { /* ignore */ }
  return applyTheme(stored === 'dark' ? 'dark' : 'light')
}

export function toggleTheme(): Theme {
  return applyTheme(getTheme() === 'dark' ? 'light' : 'dark')
}
