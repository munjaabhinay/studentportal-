import app from './app.js'
import { config } from './config.js'

app.listen(config.port, () => {
  console.log(`Portal API listening on http://localhost:${config.port}`)
  if (config.problems.length) {
    console.warn('Configuration problems:\n - ' + config.problems.join('\n - '))
  }
})
