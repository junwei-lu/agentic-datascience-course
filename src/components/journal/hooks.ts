/**
 * React bindings for the journal store. useSyncExternalStore keeps islands
 * in lockstep with EVERY writer (this tab's quiz/journal components, the
 * terminal bridge's `ads:journal` events, other tabs via `storage`).
 * The server snapshot is the frozen empty journal — progress is personal,
 * so the static HTML always renders the untouched state.
 */
import { useSyncExternalStore } from 'react';

import {
  EMPTY_JOURNAL,
  readJournal,
  subscribeJournal,
  type JournalState,
} from '../../lib/journal';

const getServerSnapshot = (): JournalState => EMPTY_JOURNAL;

export const useJournal = (): JournalState =>
  useSyncExternalStore(subscribeJournal, readJournal, getServerSnapshot);
