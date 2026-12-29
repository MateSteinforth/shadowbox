import { QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'jotai';
import { Redirect, Route, Router, Switch } from 'wouter-preact';
import Main from '~/routes/Main';
import DeviceProvider from './components/DeviceProvider';
import ErrorBoundary from './components/ErrorBoundary';
import ErrorFallback from './components/ErrorFallback';
import Layout from './components/Layout';
import { BASE_URL } from './lib/constants';
import { PATHS } from './lib/paths';
import queryClient from './lib/queryClient';
import { store } from './lib/store';

function App() {
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <Layout>
            <DeviceProvider>
              <Router base={BASE_URL.replace(/\/$/, '')}>
                <Switch>
                  <Route path="/faq">
                    <Redirect to={`${PATHS.GUIDE}#faq`} replace />
                  </Route>
                  <Route component={Main} />
                </Switch>
              </Router>
            </DeviceProvider>
          </Layout>
        </QueryClientProvider>
      </Provider>
    </ErrorBoundary>
  );
}

export default App;
