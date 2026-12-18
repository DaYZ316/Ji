export default {
  addTitle: 'Add model service',
  editTitle: 'Edit model service',
  intro: 'Connect your provider and choose a default model',
  steps: 'Setup steps',
  connectionStep: 'Connect service',
  connectionHelp: 'Choose a provider, enter the endpoint URL and API key',
  modelStep: 'Choose model',
  modelHelp: 'Open the dropdown to fetch models, or enter a model ID manually',
  draft: 'Current setup',
  savedKey: 'Saved key',
  newKey: 'Use new key',
  requiredKey: 'API key required',
  keyKeep: 'Leave blank to keep the saved key; enter a value to replace it on save',
  keyRequired: 'Enter your provider API key; stored only when you save',
  keyAddressChanged: 'Endpoint changed; enter the matching API key for the new endpoint',
  showKey: 'Show key',
  hideKey: 'Hide key',
  addressHelp: 'Enter the full API base URL, including any required /v1 path prefix',
  advanced: 'Protocol & model catalog',
  catalogHelp:
    'Leave blank to use /models under the base URL; custom catalog URL must share the same origin',
  next: 'Continue to model',
  previous: 'Back to connection',
  fetchHelp:
    'Open the model selector to fetch available models automatically, or type one manually',
  fetchNote:
    'Fetching models counts toward daily calls, generates no output, and does not replace a connection test',
  modelModes: 'Model input mode',
  listMode: 'Choose from list',
  manualMode: 'Enter manually',
  modelHelpText: 'Enter the provider model ID rather than a display name',
  found: 'Fetched {{count}} models',
  emptyModels: 'No selectable models were returned; enter a model ID manually',
  selectedOutsideList: 'Current model is not in the returned list and is kept as manual input',
  modelRouting: 'This model will use the {{protocol}} protocol',
  saveAdd: 'Add service',
  saveEdit: 'Save changes',
  saveNote:
    'Saving verifies image recognition support and returns to model service settings to switch sources or run a test',
  visionLabel: 'Vision support',
  lastSavedCheck: 'Last saved connection test',
  protocols: {
    CHAT_COMPLETIONS: 'Chat Completions',
    RESPONSES: 'Responses',
    ANTHROPIC_MESSAGES: 'Anthropic Messages',
  },
  viewPlans: 'View membership plans',
  gate: {
    badge: 'Plus / Direct',
    current: 'Current: {{tier}}',
    title: 'Unlock custom model services',
    officialDescription:
      'Your {{tier}} plan includes Jio official services out of the box; upgrade to Plus or Direct to connect your own API keys and third-party providers',
    fallbackDescription:
      'Custom third-party API key channels (BYOK) are included in Plus and Direct; for ready-to-use official credits, choose Go or Plus',
    plansAria: 'Membership plans supporting custom channels',
    plus: {
      name: 'Plus',
      price: '¥18',
      cycle: '/ mo',
      summary:
        '7,000 official credits every 7 days + 150 daily bonus credits, with free switching between official and BYOK channels',
    },
    direct: {
      name: 'Direct',
      price: '¥68',
      cycle: '/ lifetime',
      summary:
        'One-time permanent BYOK unlock with 1,000 backup official credits and 30 daily bonus credits',
    },
    officialNote:
      'If you do not need custom channels yet, switch back and use Jio Official AI directly',
    fallbackNote: 'Compare credit pools and channel benefits on the membership page',
  },
} as const
