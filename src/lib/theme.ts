export const THEME_KEY = "fox-theme";

/** Runs in <head> before paint: stored choice, else the system setting. See docs: preventing-flash-before-hydration. */
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
