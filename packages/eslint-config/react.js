/** @type {import("eslint").Linter.Config} */
module.exports = {
  extends: ["./base.js", "plugin:react/recommended", "plugin:react-hooks/recommended"],
  plugins: ["react", "react-hooks"],
  settings: {
    react: {
      version: "detect",
    },
  },
  rules: {
    // F-17: raw HTML must go through sanitizeHtml (@open-mtlms/shared/sanitize). <style> and
    // <script> are exempt: their content is CSS built from validated values and JSON-LD escaped by
    // serializeJsonLd. KaTeX output (trust off) is the other legitimate case and is disabled inline.
    "no-restricted-syntax": [
      "error",
      {
        selector:
          "JSXOpeningElement:not([name.name=/^(style|script)$/]) > JSXAttribute[name.name='dangerouslySetInnerHTML'] > JSXExpressionContainer > ObjectExpression > Property[key.name='__html'] > .value:not(CallExpression[callee.name='sanitizeHtml'])",
        message:
          "Wrap the HTML in sanitizeHtml() from @open-mtlms/shared/sanitize. Unsanitised tenant HTML is an XSS risk (F-17).",
      },
    ],
    "react/react-in-jsx-scope": "off",
    "react/prop-types": "off",
    "react/no-unescaped-entities": "off",
    "react-hooks/rules-of-hooks": "error",
    "react-hooks/exhaustive-deps": "warn",
  },
};
