import { createContext, useContext } from 'react';
import type { AppContextValue } from './types';

export const AppContext = createContext<AppContextValue | null>(null);

/**
 * Accesses the global CleanAir AI application context.
 * @throws {Error} When called outside an `AppContextProvider`.
 */
export function useAppContext(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within an AppContextProvider');
  }
  return context;
}
