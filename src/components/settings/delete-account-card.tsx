import { useState } from 'react'
import { signOut } from 'next-auth/react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

interface Account {
  email: string
  hasPassword: boolean
  deletesBusiness: boolean
}

export function DeleteAccountCard() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const { data: account, isError } = useQuery({
    queryKey: ['settings-account'],
    queryFn: async () => {
      const response = await fetch('/api/settings/account')
      if (!response.ok) throw new Error('Failed to load')
      return (await response.json()).data as Account
    },
  })

  const remove = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/settings/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new Error(body.error || 'We could not delete your account. Please try again.')
      }
    },
    onSuccess: () => signOut({ callbackUrl: '/' }),
  })

  if (isError) return <p className="text-sm text-muted-foreground">Could not load this. Please refresh the page.</p>
  if (!account) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />

  const confirmed = email.trim().toLowerCase() === account.email.toLowerCase() && (!account.hasPassword || password.length > 0)
  const busy = remove.isPending || remove.isSuccess

  return (
    <Card className="border-red-200">
      <CardHeader>
        <CardTitle>Delete account</CardTitle>
        <CardDescription>This happens at once and cannot be undone.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            remove.mutate()
          }}
        >
          {account.deletesBusiness ? (
            <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
              <li>Your leads, emails, forms, plans, posts and pictures are deleted, along with every login for this business.</li>
              <li>Your subscription is cancelled, and you are not charged again.</li>
              <li>Posts waiting to be published will not go out. Posts already on your social pages stay there.</li>
            </ul>
          ) : (
            <p className="text-sm text-gray-700">Your login and profile are deleted. The business and its leads stay with the account owner.</p>
          )}
          <div className="space-y-2">
            <label htmlFor="delete-email" className="text-sm font-medium">
              Type {account.email} to confirm
            </label>
            <Input id="delete-email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {account.hasPassword && (
            <div className="space-y-2">
              <label htmlFor="delete-password" className="text-sm font-medium">Your password</label>
              <Input
                id="delete-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}
          {remove.error && <p role="alert" className="text-sm text-red-600">{remove.error.message}</p>}
          <Button type="submit" variant="destructive" disabled={!confirmed || busy}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
            Delete my account
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
