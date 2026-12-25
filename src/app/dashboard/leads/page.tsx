'use client'

import { useState, useRef, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Header } from '@/components/layout/header'
import { Button } from '@/components/ui/button'
import type { Inquiry } from '@/lib/inquiries'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import {
  Plus,
  Search,
  Filter,
  Download,
  Upload,
  MoreHorizontal,
  Mail,
  Phone,
  Linkedin,
  ExternalLink,
  Star,
  StarOff,
  Loader2,
  X,
  Send,
  Zap,
  Check,
  ShieldOff,
  ShieldCheck,
  Database,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  MessageSquareReply,
  Pencil,
} from 'lucide-react'
import { useToast } from '@/components/ui/use-toast'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { OUTREACH_STATUSES, STATUS_LABELS } from '@/lib/lead-outreach'

const statusColors: Record<string, string> = {
  NEW: 'bg-gray-100 text-gray-700',
  DM_SENT: 'bg-yellow-100 text-yellow-800',
  ACCEPTED: 'bg-emerald-100 text-emerald-700',
  REPLIED: 'bg-teal-100 text-teal-700',
  CALL_BOOKED: 'bg-indigo-100 text-indigo-700',
  CUSTOMER: 'bg-green-100 text-green-700',
  UNSUBSCRIBED: 'bg-red-100 text-red-700',
  CONTACTED: 'bg-blue-100 text-blue-700',
  QUALIFIED: 'bg-yellow-100 text-yellow-700',
  PROPOSAL: 'bg-purple-100 text-purple-700',
  NEGOTIATION: 'bg-orange-100 text-orange-700',
  WON: 'bg-green-100 text-green-700',
  LOST: 'bg-red-100 text-red-700',
}

const sourceLabels: Record<string, string> = {
  MANUAL: 'Manual',
  LINKEDIN: 'LinkedIn',
  WEBSITE_FORM: 'Website',
  EMAIL_CAMPAIGN: 'Email',
  COLD_OUTREACH: 'Cold Outreach',
  REFERRAL: 'Referral',
  INBOUND: 'Inbound',
  EVENT: 'Event',
  API: 'API',
}

function getScoreColor(score: number): string {
  if (score >= 80) return 'text-green-600'
  if (score >= 60) return 'text-yellow-600'
  if (score >= 40) return 'text-orange-600'
  return 'text-red-600'
}

interface Lead {
  id: string
  firstName: string | null
  lastName: string | null
  email: string
  company: string | null
  jobTitle: string | null
  phone?: string | null
  linkedinUrl?: string | null
  website?: string | null
  sourceUrl?: string | null
  location?: string | null
  industry?: string | null
  companySize?: string | null
  seniority?: string | null
  status: string
  score: number
  source: string
  tags: string[]
  lastContactedAt: string | null
  doNotContact?: boolean
  replied?: boolean
  callBooked?: boolean
  linkSent?: boolean
  nextFollowUp?: string | null
  notes?: string | null
  inquiries?: Inquiry[]
}

const toDateInput = (v?: string | null) => (v ? v.slice(0, 10) : '')
const statusOptionsFor = (current: string): string[] =>
  (OUTREACH_STATUSES as readonly string[]).includes(current)
    ? [...OUTREACH_STATUSES]
    : [...OUTREACH_STATUSES, current]
const isFollowUpDue = (l: Lead) =>
  !!l.nextFollowUp &&
  toDateInput(l.nextFollowUp) <= new Date().toLocaleDateString('en-CA') &&
  !['CUSTOMER', 'LOST', 'UNSUBSCRIBED'].includes(l.status)

async function fetchLeads(params: {
  page: number
  search: string
  status: string
  source: string
  followUpDue: boolean
}) {
  const query = new URLSearchParams()
  query.set('page', String(params.page))
  query.set('limit', '50')
  if (params.search) query.set('search', params.search)
  if (params.status) query.set('status', params.status)
  if (params.source) query.set('source', params.source)
  if (params.followUpDue) query.set('followUpDue', 'true')
  const res = await fetch(`/api/leads?${query}`)
  if (!res.ok) throw new Error('Failed to fetch leads')
  return res.json()
}

export default function LeadsPage() {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  // The search box on other pages links here with ?search=
  useEffect(() => {
    const search = new URLSearchParams(window.location.search).get('search')
    if (search) setSearchQuery(search)
  }, [])
  const [sourceFilter, setSourceFilter] = useState('')
  const [followUpDueOnly, setFollowUpDueOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [selectedLeads, setSelectedLeads] = useState<string[]>([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [emailModalOpen, setEmailModalOpen] = useState(false)
  const [emailTargetLeads, setEmailTargetLeads] = useState<Lead[]>([])
  const [emailSubject, setEmailSubject] = useState('')
  const [emailBody, setEmailBody] = useState('')
  const [seqModalOpen, setSeqModalOpen] = useState(false)
  const [seqTargetLeads, setSeqTargetLeads] = useState<Lead[]>([])
  const [selectedSeqId, setSelectedSeqId] = useState('')

  // Apollo import state
  const [apolloModalOpen, setApolloModalOpen] = useState(false)
  const [apolloFilters, setApolloFilters] = useState({ jobTitles: '', companies: '', locations: '', keywords: '' })
  const [apolloResults, setApolloResults] = useState<any[]>([])
  const [apolloPage, setApolloPage] = useState(1)
  const [apolloPagination, setApollooPagination] = useState({ totalEntries: 0, totalPages: 0 })
  const [apolloSearching, setApolloSearching] = useState(false)
  const [apolloSelected, setApolloSelected] = useState<Set<string>>(new Set())
  const [apolloImporting, setApolloImporting] = useState(false)
  const [apolloError, setApolloError] = useState<string | null>(null)

  const [newLead, setNewLead] = useState({
    firstName: '',
    lastName: '',
    email: '',
    company: '',
    jobTitle: '',
    phone: '',
    linkedinUrl: '',
    website: '',
    sourceUrl: '',
    location: '',
    industry: '',
    companySize: '',
    seniority: '',
    source: 'MANUAL' as string,
  })

  const { data, isLoading, error } = useQuery({
    queryKey: ['leads', page, searchQuery, statusFilter, sourceFilter, followUpDueOnly],
    queryFn: () =>
      fetchLeads({ page, search: searchQuery, status: statusFilter, source: sourceFilter, followUpDue: followUpDueOnly }),
  })

  const patchLeadMutation = useMutation({
    mutationFn: async ({ id, ...body }: { id: string } & Record<string, unknown>) => {
      const res = await fetch(`/api/leads/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error('Failed to update lead')
      return res.json()
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['leads'] }),
    onError: (err: Error) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  })

  const createMutation = useMutation({
    mutationFn: async (leadData: typeof newLead) => {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          Object.fromEntries(Object.entries(leadData).filter(([, v]) => v !== ''))
        ),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to create lead')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      setShowAddModal(false)
      setNewLead({ firstName: '', lastName: '', email: '', company: '', jobTitle: '', phone: '', linkedinUrl: '', website: '', sourceUrl: '', location: '', industry: '', companySize: '', seniority: '', source: 'MANUAL' })
      toast({ title: 'Lead created successfully' })
    },
    onError: (err: Error) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' })
    },
  })

  const sendEmailMutation = useMutation({
    mutationFn: async (data: { leadIds: string[]; subject: string; body: string }) => {
      const res = await fetch('/api/emails/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to send email')
      }
      return res.json()
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      setEmailModalOpen(false)
      setEmailSubject('')
      setEmailBody('')
      setEmailTargetLeads([])
      setSelectedLeads([])
      toast({ title: data.message || 'Email sent successfully' })
    },
    onError: (err: Error) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' })
    },
  })

  const openEmailModal = (targets: Lead[]) => {
    setEmailTargetLeads(targets)
    setEmailSubject('')
    setEmailBody('')
    setEmailModalOpen(true)
  }

  const handleSendEmail = () => {
    if (!emailSubject.trim() || !emailBody.trim()) {
      toast({ title: 'Please fill in subject and body', variant: 'destructive' })
      return
    }
    sendEmailMutation.mutate({
      leadIds: emailTargetLeads.map((l) => l.id),
      subject: emailSubject,
      body: emailBody,
    })
  }

  const { data: seqListData } = useQuery({
    queryKey: ['sequences-list'],
    queryFn: async () => {
      const res = await fetch('/api/sequences')
      if (!res.ok) throw new Error('Failed to fetch sequences')
      return res.json()
    },
    enabled: seqModalOpen,
  })

  const enrollMutation = useMutation({
    mutationFn: async (data: { sequenceId: string; leadIds: string[] }) => {
      const res = await fetch('/api/sequences/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to enroll leads')
      }
      return res.json()
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      queryClient.invalidateQueries({ queryKey: ['sequences'] })
      setSeqModalOpen(false)
      setSelectedSeqId('')
      setSeqTargetLeads([])
      setSelectedLeads([])
      toast({ title: data.message || 'Leads enrolled' })
    },
    onError: (err: Error) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' })
    },
  })

  const openSeqModal = (targets: Lead[]) => {
    setSeqTargetLeads(targets)
    setSelectedSeqId('')
    setSeqModalOpen(true)
  }

  const handleEnroll = () => {
    if (!selectedSeqId) {
      toast({ title: 'Please select a sequence', variant: 'destructive' })
      return
    }
    enrollMutation.mutate({
      sequenceId: selectedSeqId,
      leadIds: seqTargetLeads.map((l) => l.id),
    })
  }

  const [editingLead, setEditingLead] = useState<{
    id: string
    firstName: string
    lastName: string
    email: string
    company: string
    jobTitle: string
    phone: string
    linkedinUrl: string
    website: string
    sourceUrl: string
    location: string
    industry: string
    companySize: string
    seniority: string
    status: string
    replied: boolean
    callBooked: boolean
    linkSent: boolean
    lastContactedAt: string
    nextFollowUp: string
    notes: string
    source: string
    inquiries: Inquiry[]
  } | null>(null)

  const openEditModal = (l: Lead) =>
    setEditingLead({
      id: l.id,
      firstName: l.firstName || '',
      lastName: l.lastName || '',
      email: l.email,
      company: l.company || '',
      jobTitle: l.jobTitle || '',
      phone: l.phone || '',
      linkedinUrl: l.linkedinUrl || '',
      website: l.website || '',
      sourceUrl: l.sourceUrl || '',
      location: l.location || '',
      industry: l.industry || '',
      companySize: l.companySize || '',
      seniority: l.seniority || '',
      status: l.status,
      replied: !!l.replied,
      callBooked: !!l.callBooked,
      linkSent: !!l.linkSent,
      lastContactedAt: toDateInput(l.lastContactedAt),
      nextFollowUp: toDateInput(l.nextFollowUp),
      notes: l.notes || '',
      source: l.source,
      inquiries: l.inquiries ?? [],
    })

  const updateMutation = useMutation({
    mutationFn: async ({ id, inquiries: _shownOnly, ...body }: NonNullable<typeof editingLead>) => {
      const res = await fetch(`/api/leads/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...body,
          linkedinUrl: body.linkedinUrl.trim() || null,
          website: body.website.trim() || null,
          sourceUrl: body.sourceUrl.trim() || null,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to update lead')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      setEditingLead(null)
      toast({ title: 'Lead updated' })
    },
    onError: (err: Error) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/leads/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete lead')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      toast({ title: 'Lead deleted' })
    },
  })

  const markRepliedMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/leads/${id}/replied`, { method: 'POST' })
      if (!res.ok) throw new Error('Failed to mark lead as replied')
      return res.json()
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      queryClient.invalidateQueries({ queryKey: ['sequences'] })
      toast({
        title: 'Marked as replied',
        description: `Stopped ${data.sequencesStopped} sequence(s) and ${data.campaignsStopped} AI campaign(s) for this lead.`,
      })
    },
    onError: (err: Error) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' })
    },
  })

  const toggleDncMutation = useMutation({
    mutationFn: async ({ id, doNotContact }: { id: string; doNotContact: boolean }) => {
      const res = await fetch(`/api/leads/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doNotContact }),
      })
      if (!res.ok) throw new Error('Failed to update lead')
      return res.json()
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      toast({ title: variables.doNotContact ? 'Marked as Do Not Contact' : 'Removed Do Not Contact flag' })
    },
  })

  const leads: Lead[] = data?.data || []
  const pagination = data?.pagination || { page: 1, total: 0, totalPages: 1 }

  const handleApolloSearch = async (page = 1) => {
    setApolloSearching(true)
    setApolloError(null)
    try {
      const res = await fetch('/api/apollo/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobTitles: apolloFilters.jobTitles ? apolloFilters.jobTitles.split(',').map((s) => s.trim()).filter(Boolean) : [],
          companies: apolloFilters.companies ? apolloFilters.companies.split(',').map((s) => s.trim()).filter(Boolean) : [],
          locations: apolloFilters.locations ? apolloFilters.locations.split(',').map((s) => s.trim()).filter(Boolean) : [],
          keywords: apolloFilters.keywords,
          page,
        }),
      })
      const data = await res.json()
      if (!res.ok) { setApolloError(data.error ?? 'Search failed'); return }
      setApolloResults(data.people ?? [])
      setApollooPagination({ totalEntries: data.pagination?.totalEntries ?? 0, totalPages: data.pagination?.totalPages ?? 0 })
      setApolloPage(page)
      setApolloSelected(new Set())
    } catch {
      setApolloError('Network error')
    } finally {
      setApolloSearching(false)
    }
  }

  const handleApolloImport = async () => {
    if (apolloSelected.size === 0) return
    setApolloImporting(true)
    const toImport = apolloResults.filter((p) => apolloSelected.has(p.apolloId))
    let imported = 0; let failed = 0
    for (const p of toImport) {
      if (!p.email) { failed++; continue }
      try {
        const res = await fetch('/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            firstName: p.firstName, lastName: p.lastName, email: p.email,
            company: p.company, jobTitle: p.jobTitle, linkedinUrl: p.linkedinUrl,
            source: 'COLD_OUTREACH',
          }),
        })
        if (res.ok) imported++; else failed++
      } catch { failed++ }
    }
    setApolloImporting(false)
    queryClient.invalidateQueries({ queryKey: ['leads'] })
    toast({ title: `Imported ${imported} lead${imported !== 1 ? 's' : ''} from Apollo${failed > 0 ? ` (${failed} skipped — no email)` : ''}` })
    setApolloModalOpen(false)
    setApolloResults([])
    setApolloSelected(new Set())
  }

  const toggleSelectAll = () => {
    if (selectedLeads.length === leads.length) {
      setSelectedLeads([])
    } else {
      setSelectedLeads(leads.map((l) => l.id))
    }
  }

  const toggleSelect = (id: string) => {
    setSelectedLeads((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    )
  }

  const fileInputRef = useRef<HTMLInputElement>(null)
  const cancelImportRef = useRef(false)
  const [importProgress, setImportProgress] = useState<{
    total: number; done: number; imported: number; failed: number
    finished: boolean; cancelled: boolean; fileName: string
  } | null>(null)

  const handleExport = () => {
    const allLeads: Lead[] = data?.data || []
    if (allLeads.length === 0) {
      toast({ title: 'No leads to export', variant: 'destructive' })
      return
    }
    const headers = ['First Name','Last Name','Email','Company','Job Title','Phone','LinkedIn URL','Website','Industry','Company Size','Seniority','Location','Status','Score','Source','Source URL','Tags','Do Not Contact','Date Contacted','Replied','Call Booked','Link Sent','Next Follow-up','Notes']
    const rows = allLeads.map((l) => [
      l.firstName || '',
      l.lastName || '',
      l.email,
      l.company || '',
      l.jobTitle || '',
      l.phone || '',
      l.linkedinUrl || '',
      l.website || '',
      l.industry || '',
      l.companySize || '',
      l.seniority || '',
      l.location || '',
      l.status,
      String(l.score),
      l.source,
      l.sourceUrl || '',
      (l.tags || []).join(';'),
      l.doNotContact ? 'Yes' : 'No',
      toDateInput(l.lastContactedAt),
      l.replied ? 'Yes' : 'No',
      l.callBooked ? 'Yes' : 'No',
      l.linkSent ? 'Yes' : 'No',
      toDateInput(l.nextFollowUp),
      l.notes || '',
    ])
    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `leads-export-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast({ title: `Exported ${allLeads.length} leads` })
  }

  const handleDownloadTemplate = () => {
    const headers = ['First Name','Last Name','Email','Phone','Job Title','Seniority','Company','Website','Industry','Company Size','Location','LinkedIn URL','Source','Source URL','Status','Date Contacted','Replied','Call Booked','Link Sent','Next Follow-up','Notes']
    const sample = ['John','Doe','john.doe@example.com','+1 555 123 4567','Marketing Manager','Manager','Acme Inc','https://acme.com','Software','51-200','New York','https://linkedin.com/in/johndoe','MANUAL','https://linkedin.com/posts/example','DM Sent','2026-12-01','No','No','No','2026-12-04','Follow up in 3 days']
    const csvContent = [headers, sample]
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'leads-template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    const text = await file.text()
    const lines = text.split(/\r?\n/).filter((l) => l.trim())
    if (lines.length < 2) {
      toast({ title: 'CSV must have a header row and at least one data row', variant: 'destructive' })
      return
    }

    const hdrs = parseCSVRow(lines[0]).map((h) => h.toLowerCase().trim())
    const colMap: Record<string, string[]> = {
      email: ['email', 'email address', 'e-mail'],
      firstName: ['first name', 'firstname', 'first', 'given name'],
      lastName: ['last name', 'lastname', 'last', 'surname', 'family name'],
      company: ['company', 'organization', 'org', 'company name'],
      jobTitle: ['job title', 'jobtitle', 'title', 'position', 'role'],
      phone: ['phone', 'phone number', 'mobile', 'tel'],
      location: ['location', 'city', 'address', 'region', 'country'],
      linkedinUrl: ['linkedin', 'linkedin url', 'linkedinurl', 'linkedin profile'],
      website: ['website', 'company website', 'company_website'],
      sourceUrl: ['source url', 'source_url', 'post url', 'post_url', 'lead source url'],
      industry: ['industry', 'sector'],
      companySize: ['company size', 'company_size', 'size', 'employees', 'employee count'],
      seniority: ['seniority', 'seniority level'],
      companyEmail: ['company_email', 'company email'],
      companyPhone: ['company_phone', 'company phone'],
      status: ['status', 'lead status', 'outreach status'],
      lastContactedAt: ['date contacted', 'last contacted', 'contacted on'],
      replied: ['replied', 'reply', 'reply?', 'replied?'],
      callBooked: ['call booked', 'call booked?'],
      linkSent: ['link sent', 'link sent?'],
      nextFollowUp: ['next follow-up', 'next follow up', 'next followup'],
      notes: ['notes', 'note', 'comments'],
      source: ['source', 'lead source'],
    }
    // Enrichment columns kept as-is in the lead's customFields
    const extraAliases = ['services', 'enrichment_status', 'research_source_url', 'company_linkedin']
    const getIdx = (field: string): number => {
      const aliases = colMap[field] || [field]
      return hdrs.findIndex((h) => aliases.includes(h))
    }
    const emailIdx = getIdx('email')
    if (emailIdx === -1) {
      toast({ title: 'CSV must have an "Email" column', variant: 'destructive' })
      return
    }
    const companyEmailIdx = getIdx('companyEmail')
    const companyPhoneIdx = getIdx('companyPhone')
    const normalizeUrl = (v: string): string | null => {
      const withProto = /^https?:\/\//i.test(v) ? v : `https://${v}`
      try { new URL(withProto); return withProto } catch { return null }
    }

    let imported = 0
    let failed = 0
    const jobs: Record<string, any>[] = []
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCSVRow(lines[i])
      const email = (cols[emailIdx]?.trim() || (companyEmailIdx >= 0 ? cols[companyEmailIdx]?.trim() : '')) || ''
      if (!email || !email.includes('@')) { failed++; continue }

      const leadData: Record<string, any> = { email }
      const map: [string, number][] = [
        ['firstName', getIdx('firstName')],
        ['lastName', getIdx('lastName')],
        ['company', getIdx('company')],
        ['jobTitle', getIdx('jobTitle')],
        ['phone', getIdx('phone')],
        ['location', getIdx('location')],
        ['industry', getIdx('industry')],
        ['companySize', getIdx('companySize')],
        ['seniority', getIdx('seniority')],
        ['notes', getIdx('notes')],
      ]
      for (const [key, idx] of map) {
        if (idx >= 0 && cols[idx]?.trim()) leadData[key] = cols[idx].trim()
      }
      if (!leadData.phone && companyPhoneIdx >= 0 && cols[companyPhoneIdx]?.trim()) {
        leadData.phone = cols[companyPhoneIdx].trim()
      }
      for (const key of ['linkedinUrl', 'website', 'sourceUrl']) {
        const idx = getIdx(key)
        const raw = idx >= 0 ? cols[idx]?.trim() : ''
        const url = raw ? normalizeUrl(raw) : null
        if (url) leadData[key] = url
      }
      const customFields: Record<string, string> = {}
      hdrs.forEach((h, idx) => {
        if (extraAliases.includes(h) && cols[idx]?.trim()) customFields[h] = cols[idx].trim()
      })
      if (Object.keys(customFields).length > 0) leadData.customFields = customFields
      const statusIdx = getIdx('status')
      if (statusIdx >= 0 && cols[statusIdx]?.trim()) {
        const key = cols[statusIdx].trim().toUpperCase().replace(/[\s-]+/g, '_')
        if (key === 'DO_NOT_CONTACT') leadData.status = 'UNSUBSCRIBED'
        else if (STATUS_LABELS[key]) leadData.status = key
      }
      for (const key of ['replied', 'callBooked', 'linkSent']) {
        const idx = getIdx(key)
        const v = idx >= 0 ? cols[idx]?.trim().toLowerCase() : ''
        if (v) leadData[key] = ['yes', 'y', 'true', '1'].includes(v)
      }
      for (const key of ['lastContactedAt', 'nextFollowUp']) {
        const idx = getIdx(key)
        const raw = idx >= 0 ? cols[idx]?.trim() : ''
        const d = raw ? new Date(raw) : null
        if (d && !isNaN(d.getTime())) leadData[key] = d.toISOString().slice(0, 10)
      }
      const srcIdx = getIdx('source')
      if (srcIdx >= 0 && cols[srcIdx]) {
        const v = cols[srcIdx].trim().toUpperCase().replace(/\s+/g, '_')
        if (['MANUAL','LINKEDIN','WEBSITE_FORM','EMAIL_CAMPAIGN','COLD_OUTREACH','REFERRAL','INBOUND','EVENT','API'].includes(v)) leadData.source = v
      }

      jobs.push(leadData)
    }

    const total = jobs.length + failed
    cancelImportRef.current = false
    setImportProgress({ total, done: failed, imported: 0, failed, finished: false, cancelled: false, fileName: file.name })

    let cursor = 0
    const worker = async () => {
      while (!cancelImportRef.current) {
        const i = cursor++
        if (i >= jobs.length) return
        let ok = false
        try {
          const res = await fetch('/api/leads?upsert=true', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(jobs[i]),
          })
          ok = res.ok
        } catch {}
        if (ok) imported++; else failed++
        setImportProgress((p) => p && { ...p, done: imported + failed, imported, failed })
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker))

    queryClient.invalidateQueries({ queryKey: ['leads'] })
    setImportProgress((p) => p && { ...p, done: imported + failed, imported, failed, finished: true, cancelled: cancelImportRef.current })
  }

  function parseCSVRow(row: string): string[] {
    const result: string[] = []
    let current = ''
    let inQuotes = false
    for (let i = 0; i < row.length; i++) {
      const ch = row[i]
      if (inQuotes) {
        if (ch === '"') {
          if (row[i + 1] === '"') { current += '"'; i++ }
          else inQuotes = false
        } else current += ch
      } else {
        if (ch === '"') inQuotes = true
        else if (ch === ',') { result.push(current); current = '' }
        else current += ch
      }
    }
    result.push(current)
    return result
  }

  return (
    <>
      <Header
        title="Leads"
        description="Everyone who has asked about your business, or might"
        action={
          <div className="flex items-center space-x-2">
            <input
              type="file"
              ref={fileInputRef}
              accept=".csv"
              className="hidden"
              onChange={handleImport}
            />
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
              <Upload className="mr-2 h-4 w-4" />
              Import CSV
            </Button>
            <Button variant="outline" onClick={handleDownloadTemplate}>
              <Download className="mr-2 h-4 w-4" />
              Sample CSV
            </Button>
            <Button variant="outline" onClick={() => { setApolloModalOpen(true); setApolloResults([]); setApolloSelected(new Set()); setApolloError(null) }}>
              <Database className="mr-2 h-4 w-4" />
              Apollo
            </Button>
            <Button variant="outline" onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
            <Button onClick={() => setShowAddModal(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Lead
            </Button>
          </div>
        }
      />

      {/* Add Lead Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Add New Lead</h2>
              <Button variant="ghost" size="icon" onClick={() => setShowAddModal(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                createMutation.mutate(newLead)
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">First Name</label>
                  <Input
                    value={newLead.firstName}
                    onChange={(e) => setNewLead({ ...newLead, firstName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Last Name</label>
                  <Input
                    value={newLead.lastName}
                    onChange={(e) => setNewLead({ ...newLead, lastName: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">Email *</label>
                <Input
                  type="email"
                  required
                  value={newLead.email}
                  onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Company</label>
                <Input
                  value={newLead.company}
                  onChange={(e) => setNewLead({ ...newLead, company: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Job Title</label>
                <Input
                  value={newLead.jobTitle}
                  onChange={(e) => setNewLead({ ...newLead, jobTitle: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Phone</label>
                <Input
                  type="tel"
                  value={newLead.phone}
                  onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">LinkedIn Profile URL</label>
                <Input
                  type="url"
                  placeholder="https://www.linkedin.com/in/..."
                  value={newLead.linkedinUrl}
                  onChange={(e) => setNewLead({ ...newLead, linkedinUrl: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Company Website</label>
                <Input
                  type="url"
                  placeholder="https://example.com"
                  value={newLead.website}
                  onChange={(e) => setNewLead({ ...newLead, website: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Source URL (post / lead source)</label>
                <Input
                  type="url"
                  placeholder="https://www.linkedin.com/posts/..."
                  value={newLead.sourceUrl}
                  onChange={(e) => setNewLead({ ...newLead, sourceUrl: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">Industry</label>
                  <Input
                    value={newLead.industry}
                    onChange={(e) => setNewLead({ ...newLead, industry: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Company Size</label>
                  <Input
                    placeholder="e.g. 11-50"
                    value={newLead.companySize}
                    onChange={(e) => setNewLead({ ...newLead, companySize: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Seniority</label>
                  <Input
                    placeholder="e.g. Director"
                    value={newLead.seniority}
                    onChange={(e) => setNewLead({ ...newLead, seniority: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Location</label>
                  <Input
                    value={newLead.location}
                    onChange={(e) => setNewLead({ ...newLead, location: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">Source</label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={newLead.source}
                  onChange={(e) => setNewLead({ ...newLead, source: e.target.value })}
                >
                  {Object.entries(sourceLabels).map(([val, label]) => (
                    <option key={val} value={val}>{label}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowAddModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating...</>
                  ) : (
                    'Add Lead'
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Edit Lead</h2>
              <Button variant="ghost" size="icon" onClick={() => setEditingLead(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                updateMutation.mutate(editingLead)
              }}
              className="space-y-3"
            >
              {editingLead.inquiries.map(({ at, text }, i) => (
                <div key={i} className="rounded-md bg-blue-50 p-3 text-sm text-gray-800">
                  <p className="text-xs font-medium text-blue-800">From your form{at && `, ${new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`}</p>
                  <p className="mt-1 whitespace-pre-wrap break-words">{text}</p>
                </div>
              ))}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">First Name</label>
                  <Input
                    value={editingLead.firstName}
                    onChange={(e) => setEditingLead({ ...editingLead, firstName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Last Name</label>
                  <Input
                    value={editingLead.lastName}
                    onChange={(e) => setEditingLead({ ...editingLead, lastName: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">Email *</label>
                <Input
                  type="email"
                  required
                  value={editingLead.email}
                  onChange={(e) => setEditingLead({ ...editingLead, email: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Phone</label>
                <Input
                  type="tel"
                  value={editingLead.phone}
                  onChange={(e) => setEditingLead({ ...editingLead, phone: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Company</label>
                <Input
                  value={editingLead.company}
                  onChange={(e) => setEditingLead({ ...editingLead, company: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Job Title</label>
                <Input
                  value={editingLead.jobTitle}
                  onChange={(e) => setEditingLead({ ...editingLead, jobTitle: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">LinkedIn Profile URL</label>
                <Input
                  type="url"
                  placeholder="https://www.linkedin.com/in/..."
                  value={editingLead.linkedinUrl}
                  onChange={(e) => setEditingLead({ ...editingLead, linkedinUrl: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Company Website</label>
                <Input
                  type="url"
                  placeholder="https://example.com"
                  value={editingLead.website}
                  onChange={(e) => setEditingLead({ ...editingLead, website: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Source URL (post / lead source)</label>
                <Input
                  type="url"
                  placeholder="https://www.linkedin.com/posts/..."
                  value={editingLead.sourceUrl}
                  onChange={(e) => setEditingLead({ ...editingLead, sourceUrl: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">Industry</label>
                  <Input
                    value={editingLead.industry}
                    onChange={(e) => setEditingLead({ ...editingLead, industry: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Company Size</label>
                  <Input
                    placeholder="e.g. 11-50"
                    value={editingLead.companySize}
                    onChange={(e) => setEditingLead({ ...editingLead, companySize: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Seniority</label>
                  <Input
                    placeholder="e.g. Director"
                    value={editingLead.seniority}
                    onChange={(e) => setEditingLead({ ...editingLead, seniority: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Location</label>
                  <Input
                    value={editingLead.location}
                    onChange={(e) => setEditingLead({ ...editingLead, location: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">Status</label>
                  <select
                    className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={editingLead.status}
                    onChange={(e) => setEditingLead({ ...editingLead, status: e.target.value })}
                  >
                    {statusOptionsFor(editingLead.status).map((s) => (
                      <option key={s} value={s}>{STATUS_LABELS[s] || s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Source</label>
                  <select
                    className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={editingLead.source}
                    onChange={(e) => setEditingLead({ ...editingLead, source: e.target.value })}
                  >
                    {Object.entries(sourceLabels).map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Date Contacted</label>
                  <Input
                    type="date"
                    value={editingLead.lastContactedAt}
                    onChange={(e) => setEditingLead({ ...editingLead, lastContactedAt: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Next Follow-up</label>
                  <Input
                    type="date"
                    value={editingLead.nextFollowUp}
                    onChange={(e) => setEditingLead({ ...editingLead, nextFollowUp: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex items-center gap-4 text-sm">
                {([['replied', 'Replied'], ['callBooked', 'Call Booked'], ['linkSent', 'Link Sent']] as const).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      className="rounded border-gray-300"
                      checked={editingLead[key]}
                      onChange={(e) => setEditingLead({ ...editingLead, [key]: e.target.checked })}
                    />
                    {label}
                  </label>
                ))}
              </div>
              <div>
                <label className="text-sm font-medium">Notes</label>
                <textarea
                  className="w-full min-h-[70px] rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={editingLead.notes}
                  onChange={(e) => setEditingLead({ ...editingLead, notes: e.target.value })}
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingLead(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</>
                  ) : (
                    'Save Changes'
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="p-6 space-y-4">
        {data?.stats && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {[
              { label: 'Total Leads', value: data.stats.total },
              { label: 'Replies', value: data.stats.replied },
              { label: 'Calls Booked', value: data.stats.callsBooked },
              { label: 'Customers', value: data.stats.customers },
              { label: 'Follow-ups Due', value: data.stats.followUpsDue, alert: data.stats.followUpsDue > 0 },
            ].map((s) => (
              <Card key={s.label}>
                <CardContent className="p-4 text-center">
                  <p className="text-xs font-medium uppercase text-gray-500">{s.label}</p>
                  <p className={`mt-1 text-2xl font-bold ${s.alert ? 'text-red-600' : 'text-gray-900'}`}>{s.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
        {/* Filters */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <div className="relative w-full flex-1 sm:w-auto sm:min-w-[200px]">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                  placeholder="Search leads by name, email, or company..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    setPage(1)
                  }}
                  className="pl-9"
                />
              </div>
              <select
                className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
              >
                <option value="">All Statuses</option>
                {[...OUTREACH_STATUSES, 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON'].map((s) => (
                  <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                ))}
              </select>
              <select
                className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={sourceFilter}
                onChange={(e) => { setSourceFilter(e.target.value); setPage(1) }}
              >
                <option value="">All Sources</option>
                <option value="LINKEDIN">LinkedIn</option>
                <option value="WEBSITE_FORM">Website Form</option>
                <option value="EMAIL_CAMPAIGN">Email Campaign</option>
                <option value="REFERRAL">Referral</option>
                <option value="MANUAL">Manual</option>
              </select>
              <label className="flex items-center gap-1.5 text-sm whitespace-nowrap">
                <input
                  type="checkbox"
                  className="rounded border-gray-300"
                  checked={followUpDueOnly}
                  onChange={(e) => { setFollowUpDueOnly(e.target.checked); setPage(1) }}
                />
                Follow-up due
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Bulk Actions */}
        {selectedLeads.length > 0 && (
          <Card className="bg-blue-50 border-blue-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-blue-700">
                  {selectedLeads.length} lead(s) selected
                </span>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const targets = leads.filter((l) => selectedLeads.includes(l.id))
                      openEmailModal(targets)
                    }}
                  >
                    <Mail className="mr-2 h-4 w-4" />
                    Send Email
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const targets = leads.filter((l) => selectedLeads.includes(l.id))
                      openSeqModal(targets)
                    }}
                  >
                    <Zap className="mr-2 h-4 w-4" />
                    Add to Sequence
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      selectedLeads.forEach((id) => deleteMutation.mutate(id))
                      setSelectedLeads([])
                    }}
                    className="text-red-600 hover:text-red-700"
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
          </div>
        )}

        {/* Error State */}
        {error && (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-red-600">Failed to load leads. Please try again.</p>
            </CardContent>
          </Card>
        )}

        {/* Empty State */}
        {!isLoading && !error && leads.length === 0 && (
          <Card>
            <CardContent className="p-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
                <Plus className="h-6 w-6 text-gray-600" />
              </div>
              <h3 className="mt-4 font-medium">No leads yet</h3>
              <p className="mt-1 text-sm text-gray-500">
                Get started by adding your first lead.
              </p>
              <Button className="mt-4" onClick={() => setShowAddModal(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Lead
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Leads Table */}
        {!isLoading && leads.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-3 text-left">
                      <input
                        type="checkbox"
                        checked={selectedLeads.length === leads.length && leads.length > 0}
                        onChange={toggleSelectAll}
                        className="rounded border-gray-300"
                      />
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">
                      Name
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">
                      Phone
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">
                      Company
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">
                      Status
                    </th>
                    {['Date Contacted', 'Reply?', 'Call Booked?', 'Link Sent?', 'Next Follow-up', 'Notes'].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-sm font-medium text-gray-500 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">
                      Score
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">
                      Source
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">
                      Tags
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {leads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedLeads.includes(lead.id)}
                          onChange={() => toggleSelect(lead.id)}
                          className="rounded border-gray-300"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-sm font-medium text-blue-600">
                            {(lead.firstName?.[0] || '?')}
                            {(lead.lastName?.[0] || '')}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">
                              {lead.firstName || ''} {lead.lastName || ''}
                            </p>
                            <p className="text-sm text-gray-500">{lead.email}</p>
                            {!!lead.inquiries?.length && (
                              <button type="button" onClick={() => openEditModal(lead)} title="Read what they wrote in your form" className="mt-1 line-clamp-2 max-w-[280px] text-left text-sm text-blue-700 hover:underline">
                                {lead.inquiries[0].text}
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">
                        {lead.phone || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{lead.company || '—'}</p>
                        <p className="text-sm text-gray-500">{lead.jobTitle || ''}</p>
                        {(lead.industry || lead.companySize) && (
                          <p className="text-xs text-gray-400">
                            {[lead.industry, lead.companySize].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-1">
                          <select
                            className={`rounded-full border-0 px-2.5 py-1 text-xs font-medium cursor-pointer ${
                              statusColors[lead.status] || 'bg-gray-100 text-gray-700'
                            }`}
                            value={lead.status}
                            onChange={(e) => patchLeadMutation.mutate({ id: lead.id, status: e.target.value })}
                          >
                            {statusOptionsFor(lead.status).map((s) => (
                              <option key={s} value={s}>{STATUS_LABELS[s] || s}</option>
                            ))}
                          </select>
                          {lead.doNotContact && (
                            <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-medium text-red-700">
                              <ShieldOff className="mr-0.5 h-3 w-3" />DNC
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">
                        <input
                          type="date"
                          className="rounded border border-transparent bg-transparent px-1 py-0.5 text-sm hover:border-gray-300"
                          value={toDateInput(lead.lastContactedAt)}
                          onChange={(e) => patchLeadMutation.mutate({ id: lead.id, lastContactedAt: e.target.value })}
                        />
                      </td>
                      {([['replied', 'Replied'], ['callBooked', 'Call Booked'], ['linkSent', 'Link Sent']] as const).map(([key, label]) => (
                        <td key={key} className="px-4 py-3">
                          <select
                            aria-label={label}
                            className={`rounded-full border-0 px-2.5 py-1 text-xs font-medium cursor-pointer ${
                              lead[key] ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
                            }`}
                            value={lead[key] ? 'yes' : 'no'}
                            onChange={(e) => patchLeadMutation.mutate({ id: lead.id, [key]: e.target.value === 'yes' })}
                          >
                            <option value="no">No</option>
                            <option value="yes">Yes</option>
                          </select>
                        </td>
                      ))}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <input
                          type="date"
                          className={`rounded border px-1 py-0.5 text-sm ${
                            isFollowUpDue(lead) ? 'border-red-300 bg-red-50 text-red-700 font-medium' : 'border-transparent bg-transparent hover:border-gray-300'
                          }`}
                          value={toDateInput(lead.nextFollowUp)}
                          onChange={(e) => patchLeadMutation.mutate({ id: lead.id, nextFollowUp: e.target.value })}
                        />
                      </td>
                      <td className="px-4 py-3 max-w-[200px]">
                        <p className="truncate text-sm text-gray-600" title={lead.notes || ''}>
                          {lead.notes || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-2">
                          <span className={`font-semibold ${getScoreColor(lead.score)}`}>
                            {lead.score}
                          </span>
                          {lead.score >= 80 ? (
                            <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                          ) : (
                            <StarOff className="h-4 w-4 text-gray-300" />
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm text-gray-600">
                          {sourceLabels[lead.source] || lead.source}
                        </span>
                        {lead.sourceUrl && (
                          <a
                            href={lead.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={lead.sourceUrl}
                            className="mt-0.5 flex max-w-[180px] items-center gap-1 text-xs text-blue-600 hover:underline"
                          >
                            <ExternalLink className="h-3 w-3 shrink-0" />
                            <span className="truncate">{lead.sourceUrl.replace(/^https?:\/\/(www\.)?/, '')}</span>
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {lead.tags?.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title="Edit lead"
                            onClick={() => openEditModal(lead)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEmailModal([lead])}
                          >
                            <Mail className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <Phone className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title={lead.linkedinUrl ? 'Open LinkedIn profile' : 'No LinkedIn profile saved'}
                            disabled={!lead.linkedinUrl}
                            onClick={() => window.open(lead.linkedinUrl!, '_blank', 'noopener,noreferrer')}
                          >
                                                        <Linkedin className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title={lead.sourceUrl ? 'Open source / post URL' : 'No source URL saved'}
                            disabled={!lead.sourceUrl}
                            onClick={() => window.open(lead.sourceUrl!, '_blank', 'noopener,noreferrer')}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-green-600"
                            title="Mark as replied (stops sequences and AI campaigns)"
                            disabled={markRepliedMutation.isPending}
                            onClick={() => {
                              if (confirm(`Mark ${lead.firstName} as replied? This stops all automated follow-ups for this lead.`)) {
                                markRepliedMutation.mutate(lead.id)
                              }
                            }}
                          >
                            <MessageSquareReply className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className={`h-8 w-8 ${lead.doNotContact ? 'text-red-500' : 'text-gray-400'}`}
                            title={lead.doNotContact ? 'Remove Do Not Contact' : 'Mark Do Not Contact'}
                            onClick={() => toggleDncMutation.mutate({ id: lead.id, doNotContact: !lead.doNotContact })}
                          >
                            {lead.doNotContact ? <ShieldCheck className="h-4 w-4" /> : <ShieldOff className="h-4 w-4" />}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-500 hover:text-red-700"
                            onClick={() => deleteMutation.mutate(lead.id)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between border-t px-4 py-3">
              <p className="text-sm text-gray-500">
                Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </p>
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
        )}
      </div>

      {/* Add to Sequence Modal */}
      <Dialog
        open={!!importProgress}
        onOpenChange={(open) => { if (!open && importProgress?.finished) setImportProgress(null) }}
      >
        <DialogContent className="max-w-md">
          {importProgress && (() => {
            const p = importProgress
            const pct = p.total ? Math.round((p.done / p.total) * 100) : 100
            return (
              <>
                <DialogHeader>
                  <DialogTitle>
                    {!p.finished ? 'Importing leads…' : p.cancelled ? 'Import cancelled' : 'Import complete'}
                  </DialogTitle>
                  <DialogDescription className="truncate">{p.fileName}</DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                    className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${p.finished && p.failed > 0 ? 'bg-amber-500' : p.finished ? 'bg-green-500' : 'bg-blue-600'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>{p.done} of {p.total} rows processed</span>
                    <span className="font-medium">{pct}%</span>
                  </div>
                  <div className="flex gap-4 text-sm">
                    <span className="text-green-700">{p.imported} added/updated</span>
                    <span className={p.failed ? 'text-red-600' : 'text-gray-400'}>{p.failed} skipped/failed</span>
                  </div>
                  {!p.finished && (
                    <p className="text-xs text-gray-500">Please keep this page open until the import finishes.</p>
                  )}
                  <div className="flex justify-end">
                    {p.finished ? (
                      <Button onClick={() => setImportProgress(null)}>Done</Button>
                    ) : (
                      <Button variant="outline" onClick={() => { cancelImportRef.current = true }}>
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              </>
            )
          })()}
        </DialogContent>
      </Dialog>

      <Dialog open={seqModalOpen} onOpenChange={setSeqModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add to Sequence</DialogTitle>
            <DialogDescription>
              Enroll {seqTargetLeads.length} lead(s) into an automated sequence
            </DialogDescription>
          </DialogHeader>
          {seqTargetLeads.length > 1 && (
            <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
              {seqTargetLeads.map((l) => (
                <span
                  key={l.id}
                  className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700"
                >
                  {l.firstName || ''} {l.lastName || ''}
                </span>
              ))}
            </div>
          )}
          <div className="space-y-3 pt-2">
            <div>
              <label className="text-sm font-medium">Select Sequence</label>
              {(seqListData?.data || []).length === 0 ? (
                <p className="text-sm text-gray-500 mt-1">
                  No sequences yet. Create one in the Sequences tab first.
                </p>
              ) : (
                <div className="mt-1 space-y-2 max-h-[300px] overflow-y-auto">
                  {(seqListData?.data || []).map((seq: any) => (
                    <div
                      key={seq.id}
                      onClick={() => setSelectedSeqId(seq.id)}
                      className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                        selectedSeqId === seq.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-sm">{seq.name}</p>
                          <p className="text-xs text-gray-500">
                            {seq.stepsCount} steps · {seq.enrolledCount} enrolled ·{' '}
                            <span
                              className={`font-medium ${
                                seq.status === 'ACTIVE'
                                  ? 'text-green-600'
                                  : seq.status === 'PAUSED'
                                  ? 'text-yellow-600'
                                  : 'text-gray-600'
                              }`}
                            >
                              {seq.status.charAt(0) + seq.status.slice(1).toLowerCase()}
                            </span>
                          </p>
                        </div>
                        {selectedSeqId === seq.id && (
                          <Check className="h-5 w-5 text-blue-600" />
                        )}
                      </div>
                      {seq.description && (
                        <p className="mt-1 text-xs text-gray-400">{seq.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <Button variant="outline" onClick={() => setSeqModalOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleEnroll}
                disabled={!selectedSeqId || enrollMutation.isPending}
              >
                {enrollMutation.isPending ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Enrolling...</>
                ) : (
                  <><Zap className="mr-2 h-4 w-4" />Enroll</>  
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Email Compose Modal */}
      <Dialog open={emailModalOpen} onOpenChange={setEmailModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Email</DialogTitle>
            <DialogDescription>
              {emailTargetLeads.length === 1
                ? `To: ${emailTargetLeads[0].firstName || ''} ${emailTargetLeads[0].lastName || ''} (${emailTargetLeads[0].email})`
                : `To: ${emailTargetLeads.length} recipients`}
            </DialogDescription>
          </DialogHeader>
          {emailTargetLeads.length > 1 && (
            <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
              {emailTargetLeads.map((l) => (
                <span
                  key={l.id}
                  className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700"
                >
                  {l.email}
                </span>
              ))}
            </div>
          )}
          <div className="space-y-3 pt-2">
            <div>
              <label className="text-sm font-medium">Subject</label>
              <Input
                placeholder="Email subject"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Body</label>
              <textarea
                className="w-full min-h-[160px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                placeholder="Write your email..."
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
              />
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <Button variant="outline" onClick={() => setEmailModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSendEmail} disabled={sendEmailMutation.isPending}>
                {sendEmailMutation.isPending ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending...</>
                ) : (
                  <><Send className="mr-2 h-4 w-4" />Send Email</>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Apollo Import Modal */}
      <Dialog open={apolloModalOpen} onOpenChange={(open) => { setApolloModalOpen(open); if (!open) { setApolloResults([]); setApolloSelected(new Set()) } }}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Database className="h-5 w-5 text-blue-600" />
              Import Leads from Apollo
            </DialogTitle>
            <DialogDescription>
              Search Apollo&apos;s database of 270M+ contacts and import directly into GrowZen AI.
            </DialogDescription>
          </DialogHeader>

          {/* Search Filters */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-600">Job Titles (comma-separated)</label>
              <Input
                placeholder="e.g. Owner, Office Manager"
                value={apolloFilters.jobTitles}
                onChange={(e) => setApolloFilters({ ...apolloFilters, jobTitles: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600">Companies (comma-separated)</label>
              <Input
                placeholder="e.g. Stripe, Notion"
                value={apolloFilters.companies}
                onChange={(e) => setApolloFilters({ ...apolloFilters, companies: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600">Locations (comma-separated)</label>
              <Input
                placeholder="e.g. San Francisco, New York"
                value={apolloFilters.locations}
                onChange={(e) => setApolloFilters({ ...apolloFilters, locations: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600">Keywords</label>
              <Input
                placeholder="e.g. catering, property management"
                value={apolloFilters.keywords}
                onChange={(e) => setApolloFilters({ ...apolloFilters, keywords: e.target.value })}
              />
            </div>
          </div>

          {apolloError && (
            <p className="text-sm text-red-600 bg-red-50 rounded-md px-3 py-2">{apolloError}</p>
          )}

          <Button
            onClick={() => handleApolloSearch(1)}
            disabled={apolloSearching}
            className="w-full"
          >
            {apolloSearching ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Searching Apollo...</> : <><Search className="mr-2 h-4 w-4" />Search</>}
          </Button>

          {/* Results */}
          {apolloResults.length > 0 && (
            <div className="flex-1 overflow-y-auto space-y-2 min-h-0">
              <div className="flex items-center justify-between text-sm text-gray-500 pb-1 border-b">
                <span>{apolloPagination.totalEntries.toLocaleString()} total results · Page {apolloPage} of {apolloPagination.totalPages}</span>
                <button
                  className="text-blue-600 text-xs hover:underline"
                  onClick={() => {
                    if (apolloSelected.size === apolloResults.length) setApolloSelected(new Set())
                    else setApolloSelected(new Set(apolloResults.map((p) => p.apolloId)))
                  }}
                >
                  {apolloSelected.size === apolloResults.length ? 'Deselect all' : 'Select all'}
                </button>
              </div>
              {apolloResults.map((person) => {
                const isSelected = apolloSelected.has(person.apolloId)
                return (
                  <div
                    key={person.apolloId}
                    onClick={() => {
                      const next = new Set(apolloSelected)
                      if (isSelected) next.delete(person.apolloId); else next.add(person.apolloId)
                      setApolloSelected(next)
                    }}
                    className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${isSelected ? 'border-blue-500 bg-blue-50' : 'hover:border-gray-300'}`}
                  >
                    <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${isSelected ? 'bg-blue-600 border-blue-600' : 'border-gray-300'}`}>
                      {isSelected && <Check className="h-3 w-3 text-white" />}
                    </div>
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-medium">
                      {person.firstName?.[0]}{person.lastName?.[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{person.firstName} {person.lastName}</p>
                      <p className="text-xs text-gray-500 truncate">{person.jobTitle}{person.company ? ` · ${person.company}` : ''}</p>
                    </div>
                    <div className="text-right shrink-0">
                      {person.email ? (
                        <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${person.emailStatus === 'verified' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                          {person.emailStatus === 'verified' ? '✓ verified' : person.emailStatus}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">no email</span>
                      )}
                      {person.location && <p className="text-xs text-gray-400 mt-0.5">{person.location}</p>}
                    </div>
                  </div>
                )
              })}

              {/* Pagination */}
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button variant="outline" size="sm" disabled={apolloPage <= 1 || apolloSearching} onClick={() => handleApolloSearch(apolloPage - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm text-gray-500">Page {apolloPage}</span>
                <Button variant="outline" size="sm" disabled={apolloPage >= apolloPagination.totalPages || apolloSearching} onClick={() => handleApolloSearch(apolloPage + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between border-t pt-3 shrink-0">
            <span className="text-sm text-gray-500">
              {apolloSelected.size > 0 ? `${apolloSelected.size} selected` : 'Select contacts to import'}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setApolloModalOpen(false)}>Cancel</Button>
              <Button onClick={handleApolloImport} disabled={apolloSelected.size === 0 || apolloImporting}>
                {apolloImporting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Importing...</> : <><UserPlus className="mr-2 h-4 w-4" />Import {apolloSelected.size > 0 ? apolloSelected.size : ''} Lead{apolloSelected.size !== 1 ? 's' : ''}</>}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
