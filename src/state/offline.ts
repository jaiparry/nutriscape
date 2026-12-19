/** On the phone app everything is bundled, so it always works offline. */
export type OfflineState = 'ready' | 'preparing' | 'unsupported' | 'dev';
export function useOfflineStatus(): { state: OfflineState; homeScreen: boolean } {
  return { state: 'ready', homeScreen: true };
}
