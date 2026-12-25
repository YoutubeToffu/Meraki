// What still has to happen before the emails from a growth plan can go out.
export interface OutreachSetup {
  emailConnected: boolean
  leadCount: number
  enrolledCount: number
  automaticSending: boolean
}

export function outreachStepsLeft(setup: OutreachSetup): number {
  return [setup.emailConnected, setup.leadCount > 0, setup.enrolledCount > 0].filter((done) => !done).length
}
