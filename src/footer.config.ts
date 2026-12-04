import { withBase } from './utils/base'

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
      href: withBase('/')
    },
    {
      label: 'About',
      href: withBase('/#about')
    },
    {
      label: 'Florens Review',
      href: withBase('/florens-review/')
    },
    {
      label: 'Artifacts',
      href: withBase('/artifacts/')
    },
    {
      label: 'Cookie Policy',
      href: withBase('/cookie-policy/')
    },
    {
      label: 'Privacy Policy',
      href: withBase('/privacy-policy/')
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
