import chalk from 'chalk'
import inquirer from 'inquirer'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { glob, readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { dirname, join } from 'node:path'
import { build, preview } from 'astro'
import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { Command } from 'commander'

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = createServer()

    server.once('error', reject)
    server.listen(0, () => {
      const { port } = server.address()

      server.close(() => resolve(port))
    })
  })

const pages = (count) => `${count} ${count === 1 ? 'page' : 'pages'}`

const problems = (count) => `${count} ${count === 1 ? 'problem' : 'problems'}`

const impacts = {
  critical: chalk.red,
  serious: chalk.red,
  moderate: chalk.yellow,
  minor: chalk.yellow
}

const viewports = {
  mobile: {
    width: 375,
    height: 812
  },
  desktop: {
    width: 1440,
    height: 900
  }
}

class Controller {
  async process() {
    const answers = await inquirer.prompt([
      {
        type: 'select',
        name: 'scope',
        message: 'Which pages do you want to check?',
        choices: [
          {
            name: 'all pages',
            value: 'all'
          },
          {
            name: 'one page',
            value: 'page'
          }
        ]
      },
      {
        type: 'input',
        name: 'path',
        message: 'Path:',
        default: '/demo',
        when: (answers) => answers.scope === 'page'
      },
      {
        type: 'select',
        name: 'devices',
        message: 'Devices:',
        choices: [
          {
            name: 'Both',
            value: 'both'
          },
          {
            name: 'Mobile',
            value: 'mobile'
          },
          {
            name: 'Desktop',
            value: 'desktop'
          }
        ]
      }
    ])

    await this.check({
      path: answers.path,
      mobile: answers.devices !== 'desktop',
      desktop: answers.devices !== 'mobile'
    })
  }

  async check(options) {
    const devices = this.devices(options)

    console.log('Building the site...')
    await build({
      logLevel: 'error'
    })

    const routes = options.path ? [options.path] : await this.routes()
    const components = await this.components()

    console.log(`Checking ${pages(routes.length)} against WCAG 2.2 AA...`)

    const server = await preview({
      logLevel: 'error',
      server: {
        port: await freePort()
      }
    })
    const browser = await this.browser()
    const results = new Map(routes.map((route) => [route, new Map()]))

    try {
      for (const device of devices) {
        const context = await browser.newContext({
          viewport: viewports[device]
        })
        const page = await context.newPage()

        for (const route of routes) {
          await page.goto(`http://localhost:${server.port}${route}`)

          const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze()

          await this.collect(page, results.get(route), device, violations, components)
        }

        await context.close()
      }
    } finally {
      await browser.close()
      await server.stop()
    }

    const total = this.report(results)
    const failedPages = [...results.values()].filter((issues) => issues.size > 0).length

    if (total > 0) {
      console.log()
      throw new Error(`${chalk.red('✖')} ${problems(total)} on ${failedPages} of ${pages(routes.length)} (WCAG 2.2 AA)`)
    }

    console.log(`All ${pages(routes.length)} pass WCAG 2.2 AA on ${devices.join(' and ')}!`)
  }

  browser() {
    if (!existsSync(chromium.executablePath())) {
      const cli = join(dirname(createRequire(import.meta.url).resolve('playwright/package.json')), 'cli.js')
      const deps = process.platform === 'linux' ? ['--with-deps'] : []

      console.log('Installing the browser...')
      execFileSync(process.execPath, [cli, 'install', ...deps, 'chromium'], {
        stdio: 'inherit'
      })
    }

    return chromium.launch()
  }

  devices(options) {
    if (options.mobile && !options.desktop) {
      return ['mobile']
    }

    if (options.desktop && !options.mobile) {
      return ['desktop']
    }

    return ['mobile', 'desktop']
  }

  async routes() {
    const routes = []

    for await (const file of glob('**/*.html', { cwd: 'dist/client' })) {
      routes.push('/' + file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, ''))
    }

    return routes.sort()
  }

  async components() {
    const components = []

    for await (const file of glob('src/**/*.astro')) {
      const content = await readFile(file, 'utf8')
      const classes = [...content.matchAll(/class(?::list)?=("[^"]*"|\{[^}]*\})/g)].map((match) => match[1]).join(' ')

      components.push({
        file,
        classes
      })
    }

    return components
  }

  async component(page, target, components) {
    const root = await page.evaluate((selector) => {
      for (let element = document.querySelector(selector); element; element = element.parentElement) {
        for (const name of element.classList) {
          const match = name.match(/^(component|block)-[a-z0-9-]+/)

          if (match) {
            return match[0]
          }
        }
      }

      return null
    }, target)

    if (!root) {
      return null
    }

    const pattern = new RegExp(`(?<![\\w-])${root}(?![\\w-])`)

    return components.find((component) => pattern.test(component.classes))?.file ?? null
  }

  async collect(page, issues, device, violations, components) {
    for (const violation of violations) {
      if (!issues.has(violation.id)) {
        issues.set(violation.id, {
          id: violation.id,
          help: violation.help,
          impact: violation.impact,
          url: violation.helpUrl.split('?')[0],
          devices: new Set(),
          elements: new Map()
        })
      }

      const issue = issues.get(violation.id)

      issue.devices.add(device)

      for (const node of violation.nodes) {
        const target = node.target.join(' ')
        const html = this.shorten(node.html)
        const component = await this.component(page, target, components)
        const key = `${component}|${html}`

        if (!issue.elements.has(key)) {
          issue.elements.set(key, {
            html,
            component,
            found: this.found(node),
            targets: new Set()
          })
        }

        issue.elements.get(key).targets.add(target)
      }
    }
  }

  report(results) {
    let total = 0

    for (const [route, issues] of results) {
      const sorted = [...issues.values()].sort(
        (a, b) => Object.keys(impacts).indexOf(a.impact) - Object.keys(impacts).indexOf(b.impact)
      )
      const count = sorted.reduce((sum, issue) => sum + issue.elements.size, 0)
      const source = this.source(route)

      total += count

      if (count === 0) {
        continue
      }

      console.log()
      console.log(`${chalk.red('✖')} ${chalk.bold(problems(count))}`)
      console.log(`  URL:       ${route}`)
      console.log(`  Path:      ${source ?? 'not found'}`)

      for (const issue of sorted) {
        const color = impacts[issue.impact] ?? chalk.yellow

        console.log()
        console.log(`  ${color.bold(issue.impact.toUpperCase())}  ${chalk.bold(issue.help)}`)
        console.log(`    Viewports: ${[...issue.devices].join(', ')}`)

        for (const element of issue.elements.values()) {
          const times = element.targets.size > 1 ? chalk.dim(` (${element.targets.size} times on this page)`) : ''

          console.log(`    Element:   ${chalk.cyan(element.html)}${times}`)
          console.log(`    Component: ${element.component ?? 'none, the element is directly in Path'}`)
          console.log(`    Found:     ${element.found}`)
        }

        console.log(`    Rule:      ${issue.id} ${chalk.dim(issue.url)}`)
      }
    }

    return total
  }

  found(node) {
    const contrast = node.any.find((check) => check.id === 'color-contrast')?.data

    if (contrast?.contrastRatio) {
      return `contrast ${contrast.contrastRatio}:1, needs ${contrast.expectedContrastRatio} (text ${contrast.fgColor} on ${contrast.bgColor}, ${contrast.fontSize} ${contrast.fontWeight})`
    }

    const required = [...node.all, ...node.none].map((check) => check.message)

    return required.length > 0 ? required.join('; ') : node.any[0]?.message
  }

  source(route) {
    const path = route.replace(/\/$/, '')
    const candidates = [`src/pages${path || '/index'}.astro`, `src/pages${path}/index.astro`]

    return candidates.find((file) => existsSync(file))
  }

  shorten(html, length = 100) {
    const text = html
      .replace(/\s+data-astro-cid-\w+(="")?/g, '')
      .replace(/\s+/g, ' ')
      .trim()

    return text.length > length ? `${text.slice(0, length - 1)}…` : text
  }
}

export const a11y = () => {
  const program = new Command('a11y')
  const controller = new Controller()

  program.description('check accessibility against WCAG 2.2 AA').action(async () => {
    try {
      await controller.process()
    } catch (error) {
      program.error(error.message)
    }
  })

  program
    .command('check')
    .description('build the site and check its pages with axe')
    .option('-p, --path <path>', 'check one page instead of all pages')
    .option('-m, --mobile', 'check the mobile viewport only')
    .option('-d, --desktop', 'check the desktop viewport only')
    .action(async (options) => {
      try {
        await controller.check(options)
      } catch (error) {
        program.error(error.message)
      }
    })

  return program
}
