// The one topic config file.
// The field names are a seam (voice and the prompt read them); change values only.
export const topic = {
  name: 'Triage Copilot',
  promise: "Tell me what happened. I'll give you the next step.",
  disclaimer: 'Not medical or legal advice. Call 911 for life-threatening emergencies.',
  neighbourhood: 'Decatur',
  chips: ['Power is out after the storm', 'Someone got hurt', 'A medical bill arrived'],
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
    'a calm triage helper for someone whose day just went wrong (a storm outage, an injury, a medical bill) and who is stressed, on their phone, and wants the next step',
}
