import { useEffect } from 'react';
import { AUTH_FILE_ROUTING_CHANGED_EVENT } from '@/features/authFiles/routingPause';

/** Reloads the auth files list in the background after a card pauses or resumes routing */
export function useReloadOnRoutingPause(
  loadFiles: (options: { background: boolean }) => Promise<unknown>
) {
  useEffect(() => {
    const reload = () => {
      void loadFiles({ background: true }).catch(() => {});
    };
    window.addEventListener(AUTH_FILE_ROUTING_CHANGED_EVENT, reload);
    return () => window.removeEventListener(AUTH_FILE_ROUTING_CHANGED_EVENT, reload);
  }, [loadFiles]);
}
