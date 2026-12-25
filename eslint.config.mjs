import nextVitals from 'eslint-config-next/core-web-vitals'

const config = [
  ...nextVitals,
  {
    files: ['**/*.{ts,tsx}'],
    // Existing code from before these rules. New code should follow them; the warnings show what is left.
    rules: {
      'react/no-unescaped-entities': 'off',
      'react-hooks/immutability': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/static-components': 'warn',
    },
  },
]

export default config
