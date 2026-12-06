import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { config } from '../config.js'

export const hashPassword = (password) => bcrypt.hash(password, config.bcryptRounds)

// Compared against when the account does not exist, so response timing does
// not reveal which emails are registered.
let dummyHash
const getDummyHash = () => (dummyHash ??= bcrypt.hash(randomBytes(16).toString('hex'), config.bcryptRounds))

export async function verifyPassword(password, hash) {
  if (!hash) {
    await bcrypt.compare(password, await getDummyHash())
    return false
  }
  return bcrypt.compare(password, hash)
}
