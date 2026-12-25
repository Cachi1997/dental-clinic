import { compare, hash } from 'bcryptjs'

// Each extra round takes twice as long, for the server and for an attacker.
const ROUNDS = 11

export const hashPassword = (password: string) => hash(password, ROUNDS)

// Compared when the user does not exist, so that the answer takes the same time
// and does not reveal which users there are.
const NO_USER_HASH = hashPassword('nobody has this password')

export const checkPassword = async (password: string, passwordHash?: string) =>
  (await compare(password, passwordHash ?? (await NO_USER_HASH))) &&
  passwordHash !== undefined
