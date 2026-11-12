import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export const useTheme = () => {
  return useContext(ThemeContext);
};

export const ThemeProvider = ({ children }) => {
  // Default to Night Mode (Dark)
  const [isDark, setIsDark] = useState(true);

  const applyTheme = (dark) => {
    if (dark) {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.body.classList.add('dark-theme');
      document.body.classList.remove('light-theme');
      localStorage.setItem('altsan_theme', 'dark');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
      document.body.classList.add('light-theme');
      document.body.classList.remove('dark-theme');
      localStorage.setItem('altsan_theme', 'light');
    }
  };

  useEffect(() => {
    // Check saved theme or default to Night Mode (Dark)
    const savedTheme = localStorage.getItem('altsan_theme');
    
    if (savedTheme === 'light') {
      setIsDark(false);
      applyTheme(false);
    } else {
      // Default is Night Mode
      setIsDark(true);
      applyTheme(true);
    }
  }, []);

  const toggleTheme = () => {
    setIsDark(prev => {
      const nextTheme = !prev;
      applyTheme(nextTheme);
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
