import { ArrowRight, CheckCircle2, Circle, Info } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { outreachStepsLeft, type OutreachSetup } from '@/lib/outreach-setup'

interface Props {
  result: {
    aiCampaign: { id: string; name: string }
    sequence: { id: string; name: string; steps: number }
  }
  setup: OutreachSetup | null
  onOpen: (href: string) => void
}

export function OutreachNextSteps({ result, setup, onOpen }: Props) {
  const left = setup ? outreachStepsLeft(setup) : null
  const ready = left === 0

  const steps = [
    {
      done: !!setup?.emailConnected,
      title: 'Connect your email',
      detail: 'So your emails can be sent from your own address.',
      href: '/dashboard/settings?section=email',
    },
    {
      done: !!setup && setup.leadCount > 0,
      title: 'Add your leads',
      detail: 'Type them in or upload a list.',
      href: '/dashboard/leads',
    },
    {
      done: !!setup && setup.enrolledCount > 0,
      title: 'Choose who gets the emails',
      detail: `Press Enroll next to “${result.sequence.name}”.`,
      href: '/dashboard/sequences',
    },
  ]

  return (
    <Card className={ready ? 'border-green-200 bg-green-50' : 'border-amber-200 bg-amber-50'}>
      <CardContent className="space-y-4 pt-5">
        <div>
          <p className="text-sm font-semibold text-gray-900">
            {ready ? 'Your emails are set up' : 'Your emails are written, but not sending yet'}
          </p>
          {left !== null && left > 0 && (
            <p className="text-xs text-gray-600">
              {left} step{left === 1 ? '' : 's'} left before they can go out
            </p>
          )}
        </div>

        <ol className="space-y-2">
          {steps.map((step) => (
            <li key={step.title}>
              <button
                type="button"
                onClick={() => onOpen(step.href)}
                className="flex w-full items-center gap-3 rounded-lg border bg-white px-3 py-2.5 text-left transition-colors hover:bg-gray-50"
              >
                {step.done ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600" aria-label="Done" />
                ) : (
                  <Circle className="h-5 w-5 shrink-0 text-gray-300" aria-label="To do" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-gray-900">{step.title}</span>
                  {!step.done && <span className="block break-words text-xs text-gray-500">{step.detail}</span>}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-gray-400" />
              </button>
            </li>
          ))}
        </ol>

        {setup && (
          <p className="flex items-start gap-2 text-xs text-gray-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {setup.automaticSending
              ? 'After that, emails go out by themselves on weekdays, 9 am to 5 pm New York time.'
              : 'Emails do not go out by themselves yet. After these steps, open Email Outreach and press “Send due emails”. It works on weekdays, 9 am to 5 pm New York time.'}
          </p>
        )}

        <button
          type="button"
          onClick={() => onOpen('/dashboard/sequences')}
          className="text-xs font-medium text-blue-600 hover:text-blue-700"
        >
          Read or change your {result.sequence.steps} email{result.sequence.steps === 1 ? '' : 's'}
        </button>
      </CardContent>
    </Card>
  )
}
