import globals from "globals";
import react from "eslint-plugin-react";

export default [
  { ignores: ["dist/**"] },
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { react },
    rules: {
      "no-unused-vars": "error", "no-undef": "error", "no-unreachable": "error",
      "react/jsx-uses-react": "error", "react/jsx-uses-vars": "error",
      "react/jsx-no-undef": "error", "react/jsx-key": "error",
    },
  },
];
