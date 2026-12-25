// The sales funnel on the Dashboard. Each stage covers the lead statuses that mean the same step.
export const PIPELINE_STAGES = [
  { stage: 'New', statuses: ['NEW'], color: 'bg-gray-500' },
  { stage: 'Contacted', statuses: ['CONTACTED', 'DM_SENT', 'ACCEPTED'], color: 'bg-blue-500' },
  { stage: 'Replied', statuses: ['REPLIED'], color: 'bg-yellow-500' },
  { stage: 'Call Booked', statuses: ['CALL_BOOKED'], color: 'bg-purple-500' },
  { stage: 'In Talks', statuses: ['QUALIFIED', 'PROPOSAL', 'NEGOTIATION'], color: 'bg-orange-500' },
  { stage: 'Customer', statuses: ['CUSTOMER', 'WON'], color: 'bg-green-500' },
]
