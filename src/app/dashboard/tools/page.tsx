'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Check, Loader2, Plus } from 'lucide-react'
import { Header } from '@/components/layout/header'
import { useSimpleMenu } from '@/components/layout/simple-menu'
import { sendJson } from '@/components/planner/types'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import { TOOLS, type Tool } from '@/lib/navigation'

export default function ToolsPage() {
  const added = useSimpleMenu()
  const router = useRouter()
  const { toast } = useToast()
  const { data: session } = useSession()
  const [busy, setBusy] = useState<string | null>(null)
  const canChange = ['OWNER', 'ADMIN'].includes((session?.user as { role?: string } | undefined)?.role || '')

  const change = async (tool: Tool, on: boolean) => {
    setBusy(tool.id)
    try {
      await sendJson('/api/menu', 'PATCH', { tool: tool.id, on })
      toast({ title: on ? `${tool.name} is in your menu` : `${tool.name} is out of your menu. Nothing was deleted.` })
      router.refresh() // the menu is chosen on the server
    } catch (err) {
      toast({ title: (err as Error).message, variant: 'destructive' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <Header title="More tools" description="Add only what you need. You can remove it at any time." />
      <div className="mx-auto grid max-w-5xl gap-4 p-4 sm:p-6 md:grid-cols-3">
        {TOOLS.map((tool) => {
          // The full menu already shows every tool
          const on = added === null || added.includes(tool.id)
          return (
            <Card key={tool.id}>
              <CardContent className="flex h-full flex-col gap-4 p-6">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600">
                    <tool.icon className="h-5 w-5 text-white" />
                  </div>
                  {on && <span className="flex items-center gap-1 text-xs font-medium text-green-700"><Check className="h-4 w-4" />In your menu</span>}
                </div>
                <div className="flex-1">
                  <h2 className="font-semibold text-gray-900">{tool.title}</h2>
                  <p className="mt-1 text-sm text-gray-600">{tool.description}</p>
                </div>
                <div className="flex gap-2">
                  {on ? (
                    <>
                      <Link href={tool.href} className={buttonVariants({ size: 'sm' })}>Open</Link>
                      {added && canChange && (
                        <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => change(tool, false)} aria-label={`Remove ${tool.title}`}>
                          {busy === tool.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Remove
                        </Button>
                      )}
                    </>
                  ) : canChange ? (
                    <Button size="sm" disabled={busy !== null} onClick={() => change(tool, true)} aria-label={`Add ${tool.title}`}>
                      {busy === tool.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}Add
                    </Button>
                  ) : <p className="text-sm text-gray-500">Ask an owner or admin to add this.</p>}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </>
  )
}
