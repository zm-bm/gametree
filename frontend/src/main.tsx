import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';

import App from '@/app/App';
import { createBrowserRuntime } from '@/app/runtime';
import '@/styles/main.css';

const runtime = createBrowserRuntime();

const root = ReactDOM.createRoot(document.getElementById('root')!);

root.render(
  <React.StrictMode>
    <Provider store={runtime.store}>
      <App />
    </Provider>
  </React.StrictMode>,
);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    root.unmount();
    runtime.dispose();
  });
}
