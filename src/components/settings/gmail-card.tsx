import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Loader2, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'

interface Props {
  gmail: { available: boolean; connected: boolean; expired: boolean; email: string | null }
  problem: string | null
  canManage: boolean
  onSendTest: () => void
  isSendingTest: boolean
}

export function GmailCard({ gmail, problem, canManage, onSendTest, isSendingTest }: Props) {
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const disconnect = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/gmail', { method: 'DELETE' })
      if (!response.ok) throw new Error('Please try again.')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings-email-config'] })
      toast({ title: 'Gmail disconnected' })
    },
    onError: (error: Error) =>
      toast({ title: 'Gmail was not disconnected', description: error.message, variant: 'destructive' }),
  })

  if (!gmail.available && !gmail.connected && !gmail.expired) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Gmail</CardTitle>
        <CardDescription>
          Send from your own Gmail or Google Workspace address. Replies arrive in your normal inbox.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {gmail.connected ? (
          <>
            <p className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-900">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span className="min-w-0 break-words">
                Connected as <strong>{gmail.email}</strong>
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={onSendTest} disabled={!canManage || isSendingTest}>
                {isSendingTest && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Send me a test email
              </Button>
              <Button
                variant="outline"
                disabled={!canManage || disconnect.isPending}
                onClick={() => {
                  if (confirm('Disconnect Gmail? Emails that are waiting will not be sent.')) disconnect.mutate()
                }}
              >
                Disconnect
              </Button>
            </div>
          </>
        ) : (
          <>
            {problem && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                {problem}
              </p>
            )}
            {gmail.expired && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Your Gmail connection has ended, so no emails are being sent. Please connect it again.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!canManage || !gmail.available}
                onClick={() => { window.location.href = '/api/gmail/connect' }}
              >
                <Mail className="mr-2 h-4 w-4" />
                {gmail.expired ? 'Connect Gmail again' : 'Connect Gmail'}
              </Button>
              {gmail.expired && (
                <Button variant="outline" disabled={!canManage || disconnect.isPending} onClick={() => disconnect.mutate()}>
                  Stop using Gmail
                </Button>
              )}
            </div>
            {!canManage && (
              <p className="text-sm text-gray-600">Only the account owner or an admin can connect Gmail.</p>
            )}
          </>
        )}
        <p className="text-xs text-gray-500">
          GrowZen AI can send emails for you, but it cannot read your inbox. It sends up to 50 emails a day, which helps
          keep your address out of spam folders.{' '}
          <a href="/privacy#google" target="_blank" className="underline underline-offset-2 hover:text-gray-700">
            How we handle Gmail data
          </a>
        </p>
      </CardContent>
    </Card>
  )
}
