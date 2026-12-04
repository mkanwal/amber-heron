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
      href: '/',
      sections: [
        {
          label: 'Introduction',
          href: '/#intro'
        },
        {
          label: 'I . Team',
          href: '/#team'
        },
        {
          label: 'II . About',
          href: '/#about'
        },
        {
          label: 'III . Work',
          href: '/#work'
        },
        {
          label: 'IV . Questions',
          href: '/#questions'
        },
        {
          label: 'V . Contact',
          href: '/#contact'
        }
      ]
    },
    {
      label: 'About',
      href: '/#about'
    },
    {
      label: 'Artifacts',
      href: '/artifacts/'
    },
    {
      label: 'Florens Review',
      href: '/florens-review/'
    }
  ]
}
