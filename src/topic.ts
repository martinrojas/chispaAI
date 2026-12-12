// The one topic config file. Placeholder values: swap them for the real topic.
// The field names are a seam (voice and the prompt read them); change values only.
export const topic = {
  name: 'ChispaAI',
  promise: 'One clear next step, when you need it.',
  disclaimer: 'Demo only. Not professional advice. In an emergency, call 911.',
  chips: ['I locked myself out', 'My sink is leaking', 'I lost my wallet'],
  inputPlaceholder: 'Type your question',
  sendLabel: 'Send',
  micLabel: 'voice coming',
  resetLabel: 'Start over',
  sourcesLabel: 'Sources',
  closeLabel: 'Close',
  foundLabel: 'found',
  retryLabel: 'Retry',
  copyLabel: 'Copy',
  copiedLabel: 'Copied',
  doNowLabel: 'Do this now',
  callLabel: 'Call',
  likelyCovered: 'Likely covered. Call to confirm.',
  coverageUnknown: 'Coverage unknown',
  emergencyTitle: 'Call 911 now',
  emergencyMessage: 'Stay on the line and do what the dispatcher tells you.',
  emergencyCall: 'Call 911',
  thinking: 'Thinking it through',
  errorMessage: 'Something went wrong on our side. Your question is still here.',
  /** Who the agent is and what it helps with; worker/prompt.ts builds on this. */
  agentRole:
    'a calm helper for someone who is stressed, on their phone, and wants the next step for an everyday problem',
}
