export type Theme = 'light' | 'dark'

const THEME_STORAGE_KEY = 'turtle60s:theme'
const LIGHT_THEME_COLOR = '#FF8C00'
const DARK_THEME_COLOR = '#0d120f'

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Private browsing or a full storage quota should not break the theme.
  }
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute(
      'content',
      theme === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR,
    )
  }
}
