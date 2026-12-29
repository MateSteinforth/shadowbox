import { DndProvider } from 'react-dnd/dist/core/DndProvider';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { useLocation } from 'wouter-preact';
import Page404 from '~/components/Page404';
import { isAppPath } from '~/lib/paths';
import Home from './home/Home';

function Main() {
  const [location] = useLocation();

  if (!isAppPath(location)) {
    return <Page404 />;
  }

  return (
    <DndProvider backend={HTML5Backend}>
      <Home />
    </DndProvider>
  );
}

export default Main;
