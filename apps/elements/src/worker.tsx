import { createRoot } from 'react-dom/client';
import { Sparkline } from '@elide-dev/components/components/sparkline';
import { fromChartJson, toChartJson } from '@elide-dev/components/chart-proto';
import type { ChartPropsJson, SparklinePropsJson } from '@elide-dev/components/chart-proto';
import { createWorkerChannel, observeVisibility } from '@elide-dev/components/timing';
import '@elide-dev/tokens/fonts.css';
import '@elide-dev/components/styles.css';

const host = document.getElementById('app')!;
const root = createRoot(host);
const worker = new Worker(new URL('./totals.worker.ts', import.meta.url), { type: 'module' });
const totals = createWorkerChannel<ChartPropsJson, SparklinePropsJson>(worker, result => {
  const props = fromChartJson('Sparkline', result);
  root.render(<figure>
    <Sparkline {...props} />
    <figcaption>{props.label} · {props.values.map(n => n ?? 'missing').join(', ')}</figcaption>
  </figure>);
}, error => root.render(<p role="alert">{error.message}</p>));
const stop = observeVisibility(host, totals);
window.addEventListener('pagehide', () => {
  stop();
  totals.dispose();
}, { once: true });

// Successive snapshots arrive while the worker starts. Only the newest should render.
for (const latest of [null, 1, 3]) {
  totals.push(toChartJson('Chart', {
    label: 'Hourly requests across both regions',
    labels: { empty: 'No requests', table: 'Hours', reference: 'Limit' },
    data: {
      unit: 'requests',
      categories: ['09:00', '10:00', '11:00'].map(id => ({ id, label: id })),
      series: [
        { id: 'east', label: 'East', values: [0, 4, 2] },
        { id: 'west', label: 'West', values: [0, null, latest] },
      ],
    },
  }));
}
