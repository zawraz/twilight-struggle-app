import { cronJobs } from 'convex/server'
import { internal } from './_generated/api'

const crons = cronJobs()

crons.interval('clear old rooms', { hours: 24 }, internal.game.clearOldRooms, {})

export default crons
