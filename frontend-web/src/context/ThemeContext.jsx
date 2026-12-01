import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export const useTheme = () => {
  return useContext(ThemeContext);
};

export const ThemeProvider = ({ children }) => {
  const getInitialDark = () => {
    try {
      const saved = localStorage.getItem('altsan_theme');
      if (saved === 'light') return false;
      if (saved === 'dark') return true;
      if (typeof window !== 'undefined' && window.matchMedia) {
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
    } catch {
      // ignore storage errors
    }
    return true;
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

    // Follow system preference changes if user has not manually overridden
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => {
      if (!localStorage.getItem('altsan_theme')) {
        setIsDark(e.matches);
        applyTheme(e.matches, false);
      }
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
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
