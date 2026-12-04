interface FooterConfig {
  name: string
  definition?: {
    type: string
    meaning: string
  }
  locations: string[]
  navigation: {
    label: string
    href: string
    target?: '_self' | '_blank'
  }[]
  social: {
    network: 'linkedin' | 'youtube' | 'x'
    url: string
  }[]
  credit: {
    label: string
    url: string
  }
}

export const footer: FooterConfig = {
  name: 'Florens Institute',
  definition: {
    type: '*adj.* Latin',
    meaning: 'flourishing, blooming, prosperous'
  },
  locations: ['San Francisco, CA', 'Boston, MA'],
  navigation: [
    {
      label: 'Home',
      href: '/'
    },
    {
      label: 'About',
      href: '/#about'
    },
    {
      label: 'Florens Review',
      href: '/florens-review/'
    },
    {
      label: 'Artifacts',
      href: '/artifacts/'
    },
    {
      label: 'Cookie Policy',
      href: '/cookie-policy/'
    },
    {
      label: 'Privacy Policy',
      href: '/privacy-policy/'
    }
  ],
  social: [
    {
      network: 'linkedin',
      url: 'https://www.linkedin.com/'
    },
    {
      network: 'youtube',
      url: 'https://www.youtube.com/'
    },
    {
      network: 'x',
      url: 'https://x.com/'
    }
  ],
  credit: {
    label: 'Designed by And–Now + Raiany Romanni-Klein.',
    url: ''
  }
}
