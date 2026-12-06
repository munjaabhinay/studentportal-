import express from 'express'
import session from 'express-session'
import connectPgSimple from 'connect-pg-simple'
import helmet from 'helmet'
import { config } from './config.js'
import { pool } from './db.js'
import { requireSameOrigin } from './middleware/origin.js'
import { errorHandler, notFoundHandler } from './middleware/errors.js'
import { healthRoutes } from './routes/health.routes.js'
import { authRoutes } from './routes/auth.routes.js'
import { courseRoutes } from './routes/courses.routes.js'
import { adminRoutes } from './routes/admin.routes.js'

export function createApp() {
  const app = express()
  const api = express.Router()

  app.disable('x-powered-by')
  app.set('trust proxy', 1) // Vercel / reverse proxy sets X-Forwarded-*
  app.use(helmet())
  app.use(express.json({ limit: '32kb' }))

  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  api.use(healthRoutes())

  // Without a database or secrets nothing else can work: say so clearly.
  if (config.problems.length || !pool) {
    api.use((_req, _res, next) => {
      const error = new Error(`The server is not set up yet: ${config.problems.join(' ')}`)
      error.status = 503
      error.code = 'server_not_configured'
      error.expose = true
      next(error)
    })
  } else {
    const PgStore = connectPgSimple(session)
    api.use(requireSameOrigin(config.allowedOrigins))
    api.use(session({
      name: config.cookieName,
      secret: config.sessionSecret,
      store: new PgStore({
        pool,
        schemaName: 'public',
        tableName: 'portal_sessions',
        createTableIfMissing: false,
        pruneSessionInterval: false, // pruned opportunistically (serverless-safe)
      }),
      resave: false,
      saveUninitialized: false,
      rolling: true,
      cookie: {
        httpOnly: true,
        secure: config.isProduction,
        sameSite: 'lax',
        path: '/',
        maxAge: config.sessionMaxAgeMs,
      },
    }))
    api.use(authRoutes())
    api.use(courseRoutes())
    api.use(adminRoutes())
  }

  api.use(notFoundHandler)
  app.use('/api', api)
  app.use(errorHandler)
  return app
}

const app = createApp()
export default app
