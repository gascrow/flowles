import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';

const eslintConfig = [
  {
    ignores: ['.next/**', '.test-build/**', 'backend/**', '.docs/**', 'node_modules/**'],
  },
  ...nextCoreWebVitals,
  {
    // eslint-plugin-react-hooks v7 enables React Compiler rules as errors by default.
    // Keep them as warnings for incremental cleanup while React Compiler is not enabled;
    // rules-of-hooks and exhaustive-deps remain errors.
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/static-components': 'warn',
    },
  },
];

export default eslintConfig;
