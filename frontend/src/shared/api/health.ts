import { checkServiceConnection } from './client'

export async function getHealth(signal: AbortSignal): Promise<void> {
  await checkServiceConnection(signal)
}
