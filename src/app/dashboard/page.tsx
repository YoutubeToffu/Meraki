'use client'

import { useQuery } from '@tanstack/react-query'
import { Header } from '@/components/layout/header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Users,
  Mail,
  Calendar,
  CalendarDays,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  Sparkles,
  Loader2,
  Target,
  ArrowRight,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { PIPELINE_STAGES } from '@/lib/pipeline'
import { STATUS_LABELS } from '@/lib/lead-outreach'
import { outreachStepsLeft, type OutreachSetup } from '@/lib/outreach-setup'

export default function DashboardPage() {
  const router = useRouter()

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const res = await fetch('/api/dashboard')
      if (!res.ok) throw new Error('Failed')
      return (await res.json()).data as {
        totalLeads: number
        emailsSent: number
        meetings: number
        templates: number
        pipeline: { stage: string; count: number }[]
      }
    },
  })

  const { data: leadsData } = useQuery({
    queryKey: ['dashboard-leads'],
    queryFn: async () => {
      const res = await fetch('/api/leads?limit=5&sortBy=createdAt&sortOrder=desc')
      if (!res.ok) throw new Error('Failed')
      return res.json()
    },
  })

  const { data: growthPlan, isLoading: planLoading } = useQuery({
    queryKey: ['onboarding-plan'],
    queryFn: async () => {
      const res = await fetch('/api/onboarding/plan')
      if (!res.ok) return null
      const json = await res.json()
      return json.data as { generatedPlan?: string | null; completedAt?: string | null; activatedAt?: string | null } | null
    },
  })
  const { data: activation } = useQuery({
    queryKey: ['onboarding-activation'],
    enabled: !!growthPlan?.activatedAt,
    queryFn: async () => {
      const res = await fetch('/api/onboarding/activate')
      if (!res.ok) return null
      return (await res.json()) as { setup?: OutreachSetup }
    },
  })
  const stepsLeft = activation?.setup ? outreachStepsLeft(activation.setup) : null
  const hasPlan = !!(growthPlan?.generatedPlan || growthPlan?.completedAt)

  // A dash means the number could not be loaded, which is not the same as 0
  const show = (value?: number) => value?.toLocaleString() ?? '—'
  const recentLeads = leadsData?.data || []
  const statCards = [
    {
      name: 'Total Leads',
      value: show(stats?.totalLeads),
      icon: Users,
      color: 'bg-blue-500',
    },
    {
      name: 'Emails Sent',
      value: show(stats?.emailsSent),
      icon: Mail,
      color: 'bg-green-500',
    },
    {
      name: 'Meetings Booked',
      value: show(stats?.meetings),
      icon: Calendar,
      color: 'bg-purple-500',
    },
    {
      name: 'Templates',
      value: show(stats?.templates),
      icon: TrendingUp,
      color: 'bg-orange-500',
    },
  ]

  return (
    <>
      <Header
        title="Dashboard"
        description="Welcome back! Here's what's happening with your leads."
        action={
          <Button onClick={() => router.push('/dashboard/leads')}>
            <Plus className="mr-2 h-4 w-4" />
            Add Lead
          </Button>
        }
      />

      <div className="p-4 sm:p-6 space-y-6">
        <Card>
          <CardContent className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-600">
              <CalendarDays className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-gray-900">Plan a month of social media posts</p>
              <p className="text-sm text-muted-foreground">Enter your website and get posts with pictures, ready for you to approve.</p>
            </div>
            <Button className="w-full shrink-0 sm:w-auto" variant="outline" onClick={() => router.push('/dashboard/planner')}>
              Open Social Planner
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        {/* Growth Planner (moved here from the sidebar) */}
        {!planLoading && (
          <Card className={hasPlan ? '' : 'border-blue-200 bg-blue-50'}>
            <CardContent className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600">
                <Target className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`font-semibold ${hasPlan ? 'text-gray-900' : 'text-blue-900'}`}>
                  {hasPlan ? 'Your growth plan' : 'Build your growth plan'}
                </p>
                <p className={`text-sm ${hasPlan ? 'text-muted-foreground' : 'text-blue-700'}`}>
                  {hasPlan
                    ? growthPlan?.activatedAt
                      ? stepsLeft === null
                        ? 'Your emails are written. Open your plan to see what is left to set up.'
                        : stepsLeft > 0
                        ? `Your emails are written. ${stepsLeft} step${stepsLeft === 1 ? '' : 's'} left before they can go out.`
                        : 'Your emails are set up. Open your plan to review it.'
                      : 'Your plan is ready. Next, let the AI write your emails.'
                    : 'Tell us about your business and get a simple plan to win more customers.'}
                </p>
              </div>
              <Button className="w-full shrink-0 sm:w-auto" variant={hasPlan ? 'outline' : 'default'} onClick={() => router.push('/dashboard/onboarding')}>
                {hasPlan ? 'Open Growth Planner' : 'Start'}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {statCards.map((stat) => (
            <Card key={stat.name}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className={`rounded-lg p-2 ${stat.color}`}>
                    <stat.icon className="h-5 w-5 text-white" />
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-2xl font-bold">
                    {statsLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : stat.value}
                  </p>
                  <p className="text-sm text-muted-foreground">{stat.name}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Recent Leads */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Recent Leads</CardTitle>
              <CardDescription>
                The newest people on your list
              </CardDescription>
            </CardHeader>
            <CardContent>
              {recentLeads.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Users className="mx-auto h-8 w-8 mb-2" />
                  <p>No leads yet. Add your first lead to get started.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {recentLeads.map((lead: any) => (
                    <div
                      key={lead.id}
                      className="flex items-start space-x-4 rounded-lg border p-4"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-sm font-medium text-blue-600">
                        {(lead.firstName?.[0] || '?')}
                        {(lead.lastName?.[0] || '')}
                      </div>
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <p className="font-medium">
                            {lead.firstName || ''} {lead.lastName || ''}
                          </p>
                          <span className="text-xs text-muted-foreground">
                            {new Date(lead.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {lead.company || lead.email}
                        </p>
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          lead.status === 'NEW' ? 'bg-gray-100 text-gray-700' :
                          lead.status === 'CONTACTED' ? 'bg-blue-100 text-blue-700' :
                          lead.status === 'QUALIFIED' ? 'bg-yellow-100 text-yellow-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {STATUS_LABELS[lead.status] ?? lead.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Sparkles className="h-5 w-5 text-purple-500" />
                <span>Quick Actions</span>
              </CardTitle>
              <CardDescription>
                Get started with common tasks
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <Button variant="outline" className="w-full justify-start" onClick={() => router.push('/dashboard/leads')}>
                  <Users className="mr-2 h-4 w-4" />
                  Manage Leads
                </Button>
                <Button variant="outline" className="w-full justify-start" onClick={() => router.push('/dashboard/templates')}>
                  <Mail className="mr-2 h-4 w-4" />
                  Email Templates
                </Button>
                <Button variant="outline" className="w-full justify-start" onClick={() => router.push('/dashboard/sequences')}>
                  <TrendingUp className="mr-2 h-4 w-4" />
                  Sequences
                </Button>
                <Button variant="outline" className="w-full justify-start" onClick={() => router.push('/dashboard/ai')}>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Write with AI
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Pipeline Overview */}
        <Card>
          <CardHeader>
            <CardTitle>Pipeline Overview</CardTitle>
            <CardDescription>
              Track your leads through the sales funnel
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 sm:flex sm:items-center sm:justify-between sm:gap-0 sm:space-x-4">
              {PIPELINE_STAGES.map((stage, index) => (
                <div key={stage.stage} className="flex-1 text-center">
                  <div className="relative">
                    <div className={`h-2 ${stage.color} rounded-full`} />
                    {index < PIPELINE_STAGES.length - 1 && (
                      <div className="absolute -right-2 top-1/2 hidden -translate-y-1/2 sm:block">
                        <svg
                          className="h-4 w-4 text-gray-300"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </div>
                    )}
                  </div>
                  <p className="mt-2 text-xl font-bold sm:text-2xl">{show(stats?.pipeline.find((p) => p.stage === stage.stage)?.count)}</p>
                  <p className="text-xs text-muted-foreground sm:text-sm">{stage.stage}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
