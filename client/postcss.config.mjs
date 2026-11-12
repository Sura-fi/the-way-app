/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    tailwindcss: {},
    // Adds -webkit- and other vendor prefixes for the browsers in
    // package.json "browserslist" (older iPhones and Android phones).
    // A custom PostCSS config replaces Next's built-in one, so this has
    // to be listed explicitly.
    autoprefixer: {},
  },
};

export default config;
