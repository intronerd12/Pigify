import React, { createContext, useContext, useEffect } from 'react';

// Permanently locked to Luna, La Union White & Golden-Yellow Light Theme
const ThemeContext = createContext({
  theme: 'light',
  toggleTheme: () => {},
  setTheme: () => {},
  isDark: false,
});

export const ThemeProvider = ({ children }) => {
  const theme = 'light';

  useEffect(() => {
    try {
      document.documentElement.setAttribute('data-theme', 'light');
      document.body.classList.remove('theme-dark');
      document.body.classList.add('theme-light');
      localStorage.setItem('pigify-theme', 'light');
    } catch (e) {
      console.warn('Theme storage error:', e);
    }
  }, []);

  const toggleTheme = () => {};
  const setTheme = () => {};

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme, isDark: false }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);

export default ThemeContext;
