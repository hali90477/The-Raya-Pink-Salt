import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'php-cpanel/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
