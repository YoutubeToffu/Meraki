import type { SocialPlatformId } from '@/lib/social/platforms'

// Networks the planner writes for. All of them accept a single picture with text.
export const PLANNER_PLATFORMS = ['FACEBOOK', 'INSTAGRAM', 'LINKEDIN', 'X'] as const satisfies readonly SocialPlatformId[]
export type PlannerPlatform = (typeof PLANNER_PLATFORMS)[number]

export const PLANNER_LABELS: Record<PlannerPlatform, string> = {
  FACEBOOK: 'Facebook',
  INSTAGRAM: 'Instagram',
  LINKEDIN: 'LinkedIn',
  X: 'X',
}

export const PLANNER_TONES = ['friendly', 'professional', 'playful', 'expert', 'warm'] as const

export const isPlannerPlatform = (v: string): v is PlannerPlatform =>
  (PLANNER_PLATFORMS as readonly string[]).includes(v)
