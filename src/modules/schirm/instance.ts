import { createContext, useContext } from 'react';

/** Which copy of a widget is this? Lets two sticky notes or stopwatches on one board keep their own content. */
export interface WidgetInstance { key: string; boardId: string }
export const InstanceContext = createContext<WidgetInstance>({ key: 'haupt', boardId: 'allein' });
export const useInstance = () => useContext(InstanceContext);
/** Widgets that make sense more than once on the same board. */
export const REPEATABLE = new Set(['notizzettel', 'stoppuhr', 'zufall']);
