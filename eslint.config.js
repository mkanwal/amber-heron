import { globalIgnores } from 'eslint/config'
import { neostandard, plugins, resolveIgnoresFromGitignore } from 'neostandard'
import astro from 'eslint-plugin-astro'

export default [
  globalIgnores([...resolveIgnoresFromGitignore(), 'example/', 'public/letter/']),
  ...neostandard({
    ts: true,
    noStyle: true
  }),
  ...astro.configs.recommended,
  ...astro.configs['jsx-a11y-recommended'],
  {
    plugins: {
      '@stylistic': plugins['@stylistic']
    },
    rules: {
      '@stylistic/object-curly-newline': [
        'error',
        {
          ObjectExpression: {
            minProperties: 2,
            consistent: true
          }
        }
      ],
      '@stylistic/object-property-newline': 'error'
    }
  }
]
