import type { Express } from 'express'
import supertest from 'supertest'

export const TEST_TOKEN = 'test-session'

// supertest with the session of a receptionist, which setup.ts creates before
// every test.
export const request = (app: Express) =>
  supertest.agent(app).set('Cookie', `session=${TEST_TOKEN}`)
