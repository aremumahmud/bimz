// Load test (GET pages only; POSTs are rate-limited per IP). Run: k6 run scripts/load-test.k6.js  (BASE_URL=... to override)
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';
const U = __ENV.BASE_URL || 'https://staging-qa-bimz.aremumahmud2003.workers.dev';
const PAGES = ['/', '/shop', '/medical', '/medical-support', '/resources', '/resources/colour-guide', '/guide', '/consult', '/faq', '/api/products'];
const control = new Trend('edge_only_ms', true);
const errs = new Rate('server_errors');
export const options = {
  scenarios: {
    ramp: { executor: 'ramping-vus', startVUs: 0, stages: [
      { duration: '20s', target: 10 }, { duration: '40s', target: 10 },
      { duration: '20s', target: 25 }, { duration: '40s', target: 25 },
      { duration: '20s', target: 50 }, { duration: '40s', target: 50 },
      { duration: '20s', target: 100 }, { duration: '40s', target: 100 },
      { duration: '10s', target: 0 } ] },
  },
  summaryTrendStats: ['avg', 'p(50)', 'p(90)', 'p(95)', 'p(99)', 'max'],
};
export default function () {
  const p = PAGES[Math.floor(Math.random() * PAGES.length)];
  const r = http.get(U + p, { tags: { page: p }, timeout: '30s' });
  errs.add(r.status >= 500 || r.status === 0);
  check(r, { '200': (x) => x.status === 200 });
  if (Math.random() < 0.1) control.add(http.get(U + '/cdn-cgi/trace', { tags: { page: 'trace' } }).timings.waiting);
  sleep(1);
}
