import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const repository = 'https://github.com/Prime-Y01/Coord-JC'
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const [ref] = process.argv.slice(2)
if (!ref) throw Error('Pass the release tag or full commit ID.')
const commit = git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`)
const manifest = JSON.parse(git('show', `${commit}:package.json`))
if (!manifest.dsh?.bundle?.patch || !manifest.engines?.dsh) throw Error('Missing DSH package metadata')
const previous = existsSync('index.json') ? JSON.parse(readFileSync('index.json', 'utf8')).plugins.find(p => p.name === manifest.name)?.versions || [] : []
const existing = previous.find(entry => entry.version === manifest.version)
if (existing && existing.source.commit !== commit) throw Error('This version already refers to another commit')
const entry = {
  version: manifest.version, publishTimestamp: Number(git('show', '-s', '--format=%ct', commit)),
  source: { type: 'git', url: repository, commit }, engines: { dsh: manifest.engines.dsh },
}
const title = { en: 'Coord-JC plugin', zh: 'Coord-JC 插件' }
const index = { format: 1, title, plugins: [{ name: manifest.name, title, author: 'Prime-Y01', homepage: repository,
  description: { en: 'Collaborating models, shared image observations, and work records in a DSH conversation.', zh: '在 DSH 普通对话中组织多个模型、分配识图工作并查看协作记录。' },
  repository: { url: repository }, versions: [entry, ...previous.filter(v => v.version !== entry.version)],
}] }
writeFileSync('index.json', JSON.stringify(index, null, 2) + '\n')
