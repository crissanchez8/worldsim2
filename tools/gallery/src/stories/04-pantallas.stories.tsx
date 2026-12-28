import { EntityScreen } from '../entity-screen';
import { LiveScreen } from '../live-screen';
import type { StoryPage } from '../story';

const pages: readonly StoryPage[] = [
  { id: 'vivo', group: 'Pantallas', title: 'Vista en vivo', note: '', full: <LiveScreen /> },
  {
    id: 'ficha',
    group: 'Pantallas',
    title: 'Ficha de un estado',
    note: '',
    full: <EntityScreen />,
  },
];
export default pages;
