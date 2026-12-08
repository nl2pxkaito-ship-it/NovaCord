import test from 'node:test'
import assert from 'node:assert/strict'
import { planFileSync } from './syncPlan.js'

test('syncs the side that changed since the previous shared version', () => {
  assert.equal(planFileSync({ r2Hash: 'r2-new', pterodactylHash: 'old', previousHash: 'old' }), 'r2-to-pterodactyl')
  assert.equal(planFileSync({ r2Hash: 'old', pterodactylHash: 'host-new', previousHash: 'old' }), 'pterodactyl-to-r2')
})

test('preserves simultaneous edits instead of silently overwriting one', () => {
  assert.equal(planFileSync({ r2Hash: 'r2-new', pterodactylHash: 'host-new', previousHash: 'old' }), 'preserve-conflict-and-use-r2')
  assert.equal(planFileSync({ r2Hash: 'r2-new', pterodactylHash: 'host-new', previousHash: null }), 'preserve-conflict-and-use-r2')
})

test('does not discard a changed file when the other side deleted its copy', () => {
  assert.equal(planFileSync({ r2Hash: 'r2-new', pterodactylHash: null, previousHash: 'old' }), 'r2-to-pterodactyl')
  assert.equal(planFileSync({ r2Hash: null, pterodactylHash: 'host-new', previousHash: 'old' }), 'pterodactyl-to-r2')
})

test('propagates a confirmed deletion only when the surviving file is unchanged', () => {
  assert.equal(planFileSync({ r2Hash: 'old', pterodactylHash: null, previousHash: 'old' }), 'delete-r2')
  assert.equal(planFileSync({ r2Hash: null, pterodactylHash: 'old', previousHash: 'old' }), 'delete-pterodactyl')
})
