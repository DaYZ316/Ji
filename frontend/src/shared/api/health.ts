import { requestJson } from './client'

export async function getHealth(signal: AbortSignal): Promise<void> {
  const health = await requestJson<{ status: string }>('/actuator/health', { signal })
  if (health.status !== 'UP') {
    throw new Error('Service is not healthy.')
  }
}
