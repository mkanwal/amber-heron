import { Command } from 'commander'
import { a11y } from './commands/a11y.js'

const program = new Command()

program.name('florens').description('florens.bio project cli').version('1.0.0')

program.addCommand(a11y())

await program.parseAsync(process.argv)
