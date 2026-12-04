export default {
  extends: ['stylelint-config-standard-scss', 'stylelint-config-html/astro'],
  ignoreFiles: ['dist/**', 'example/**', 'node_modules/**'],
  rules: {
    'selector-class-pattern': null,
    'selector-pseudo-class-no-unknown': [
      true,
      {
        ignorePseudoClasses: ['global']
      }
    ],
    'value-keyword-case': [
      'lower',
      {
        ignoreProperties: ['font-family', '/^--font-/']
      }
    ]
  }
}
