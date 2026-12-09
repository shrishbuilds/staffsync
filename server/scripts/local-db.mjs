/**
 * Optional local MongoDB for machines that do not have MongoDB installed.
 *
 *     npm run db:local
 *
 * It reuses the mongod binary that mongodb-memory-server downloads for the
 * test suite, but points it at a normal data directory so data survives a
 * restart. If you already run MongoDB locally, use that instead and ignore
 * this script.
 */
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { MongoBinary } from 'mongodb-memory-server'

const port = process.env.DB_PORT || '27017'
const dbPath = path.resolve(process.env.DB_PATH || '.data/mongo')

mkdirSync(dbPath, { recursive: true })

let binary
try {
  binary = await MongoBinary.getPath({})
} catch (error) {
  console.error('Could not locate a MongoDB binary.')
  console.error('Install MongoDB Community Server, or run `npm install` first so the test binary is fetched.')
  console.error(error.message)
  process.exit(1)
}

console.log(`Starting MongoDB on mongodb://127.0.0.1:${port}`)
console.log(`Data directory: ${dbPath}`)
console.log('Press Ctrl+C to stop.\n')

const child = spawn(
  binary,
  ['--dbpath', dbPath, '--port', String(port), '--bind_ip', '127.0.0.1', '--quiet'],
  { stdio: 'inherit' },
)

const stop = () => child.kill('SIGINT')
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
child.on('exit', (code) => process.exit(code ?? 0))
