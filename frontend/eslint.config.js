import js from "@eslint/js";
import reactPlugin from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import eslintConfigPrettier from "eslint-config-prettier";

export default [
  {
    ignores: ["dist/**", "coverage/**", "node_modules/**", "**/*.cjs"],
  },
  js.configs.recommended,
  eslintConfigPrettier,
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
      globals: {
        AbortController: "readonly",
        alert: "readonly",
        Blob: "readonly",
        BroadcastChannel: "readonly",
        cancelAnimationFrame: "readonly",
        confirm: "readonly",
        CustomEvent: "readonly",
        Event: "readonly",
        EventTarget: "readonly",
        File: "readonly",
        FileReader: "readonly",
        FormData: "readonly",
        Headers: "readonly",
        Image: "readonly",
        IntersectionObserver: "readonly",
        MutationObserver: "readonly",
        Notification: "readonly",
        Promise: "readonly",
        Request: "readonly",
        ResizeObserver: "readonly",
        Response: "readonly",
        URL: "readonly",
        URLSearchParams: "readonly",
        WebSocket: "readonly",
        Window: "readonly",
        atob: "readonly",
        btoa: "readonly",
        clearInterval: "readonly",
        clearTimeout: "readonly",
        console: "readonly",
        crypto: "readonly",
        document: "readonly",
        fetch: "readonly",
        history: "readonly",
        localStorage: "readonly",
        location: "readonly",
        navigator: "readonly",
        performance: "readonly",
        process: "readonly",
        queueMicrotask: "readonly",
        requestAnimationFrame: "readonly",
        sessionStorage: "readonly",
        setInterval: "readonly",
        setTimeout: "readonly",
        window: "readonly",
      },
    },
    plugins: {
      react: reactPlugin,
      "react-hooks": reactHooks,
    },
    settings: {
      react: { version: "detect" },
    },
    rules: {
      "react/prop-types": "warn",
      "react/jsx-uses-react": "off",
      "react/jsx-uses-vars": "error",
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^(React|_)",
          ignoreRestSiblings: true,
        },
      ],
    },
  },
  {
    files: ["src/serviceWorker.js"],
    languageOptions: {
      globals: {
        caches: "readonly",
        clients: "readonly",
        self: "readonly",
      },
    },
  },
  {
    files: [
      "src/**/*.test.{js,jsx}",
      "tests/**/*.js",
      "**/__tests__/**/*.{js,jsx}",
      "**/*.test.{js,jsx}",
    ],
    languageOptions: {
      globals: {
        describe: "readonly",
        it: "readonly",
        test: "readonly",
        expect: "readonly",
        beforeAll: "readonly",
        afterAll: "readonly",
        beforeEach: "readonly",
        afterEach: "readonly",
        jest: "readonly",
        vi: "readonly",
      },
    },
  },
];
