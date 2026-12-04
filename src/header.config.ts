import { withBase } from './utils/base'

interface HeaderLink {
  label: string
  href: string
  target?: '_self' | '_blank'
}

interface HeaderConfig {
  name: string
  definition?: {
    type: string
    meaning: string
  }
  navigation: (HeaderLink & {
    sections?: HeaderLink[]
  })[]
}

export const header: HeaderConfig = {
  name: 'Florens Institute',
  definition: {
    type: '*adj.* Latin',
    meaning: 'flourishing, blooming, prosperous'
  },
  navigation: [
    {
      label: 'Home',
      href: withBase('/'),
      sections: [
        {
          label: 'Introduction',
          href: withBase('/#intro')
        },
        {
          label: 'I . Team',
          href: withBase('/#team')
        },
        {
          label: 'II . About',
          href: withBase('/#about')
        },
        {
          label: 'III . Work',
          href: withBase('/#work')
        },
        {
          label: 'IV . Questions',
          href: withBase('/#questions')
        },
        {
          label: 'V . Contact',
          href: withBase('/#contact')
        }
      ]
    },
    {
      label: 'About',
      href: withBase('/#about')
    },
    {
      label: 'Artifacts',
      href: withBase('/artifacts/')
    },
    {
      label: 'Florens Review',
      href: withBase('/florens-review/')
    }
  ]
}
