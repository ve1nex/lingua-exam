export default [{
  files: ['scripts/**/*.js'],
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
    globals: Object.fromEntries([
      'document', 'window', 'location', 'sessionStorage', 'fetch', 'URL', 'setTimeout',
      'clearTimeout', 'AbortController'
    ].map((name) => [name, 'readonly']))
  },
  rules: {
    'no-undef': 'error',
    'no-unused-vars': 'error',
    'no-unreachable': 'error',
    'no-dupe-keys': 'error',
    eqeqeq: 'error'
  }
}];
