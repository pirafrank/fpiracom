(function () {
  var STORAGE_KEY = 'theme';
  var root = document.documentElement;
  var mediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function getEffectiveTheme() {
    var explicit = root.getAttribute('data-theme');
    if (explicit === 'dark' || explicit === 'light') {
      return explicit;
    }
    return mediaQuery && mediaQuery.matches ? 'dark' : 'light';
  }

  function updateButtonState(button, theme) {
    if (!button) {
      return;
    }
    var isDark = theme === 'dark';
    button.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    button.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
    button.setAttribute('title', isDark ? 'Switch to light theme' : 'Switch to dark theme');
  }

  function applyTheme(theme, persist) {
    root.setAttribute('data-theme', theme);
    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch (e) {}
    }
    updateButtonState(document.getElementById('theme-toggle'), theme);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var button = document.getElementById('theme-toggle');
    updateButtonState(button, getEffectiveTheme());

    if (button) {
      button.addEventListener('click', function () {
        var next = getEffectiveTheme() === 'dark' ? 'light' : 'dark';
        applyTheme(next, true);
      });
    }

    if (mediaQuery && mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', function (event) {
        var hasSaved = false;
        try {
          var saved = localStorage.getItem(STORAGE_KEY);
          hasSaved = saved === 'dark' || saved === 'light';
        } catch (e) {}
        if (!hasSaved) {
          updateButtonState(button, event.matches ? 'dark' : 'light');
        }
      });
    }
  });
})();
