import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export const useTheme = () => useContext(ThemeContext);

export const ThemeProvider = ({ children }) => {
  const getInitialDark = () => {
    try {
      const saved = localStorage.getItem('altsan_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // ignore storage errors
    }
    return false; // Default to clean Light SaaS mode
  };

  const [isDark, setIsDark] = useState(getInitialDark);

  const applyTheme = (dark, persist = false) => {
    if (dark) {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.body.classList.add('theme-ocean');
      document.body.classList.remove('theme-sand');
      if (persist) localStorage.setItem('altsan_theme', 'dark');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
      document.body.classList.add('theme-sand');
      document.body.classList.remove('theme-ocean');
      if (persist) localStorage.setItem('altsan_theme', 'light');
    }
  };

  useEffect(() => {
    applyTheme(isDark, false);
  }, []);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const nextTheme = !prev;
      applyTheme(nextTheme, true);
      return nextTheme;
    });
  };

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export default ThemeProvider;
