// k6 load test — see docs/ARCHITECTURE.md §9.
// BASE_URL=https://<preview>.vercel.app RESTAURANT=burger-lab BRANCH=<uuid> MENU_VERSION=<uuid> k6 run tests/load/k6-orders.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { uuidv4 } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

const BASE = __ENV.BASE_URL;
export const options = {
  scenarios: {
    browse: { executor: 'ramping-vus', exec: 'browse', startVUs: 0,
      stages: [{ duration: '3m', target: 5000 }, { duration: '10m', target: 5000 }, { duration: '1m', target: 0 }] },
    order: { executor: 'constant-arrival-rate', exec: 'order', rate: 300, timeUnit: '1m',
      duration: '10m', startTime: '3m', preAllocatedVUs: 50, maxVUs: 200 },
  },
  thresholds: {
    'http_req_failed': ['rate<0.005'],
    'http_req_duration{scenario:order}': ['p(95)<800'],
  },
};

export function browse() {
  const r = http.get(`${BASE}/ar/r/${__ENV.RESTAURANT}`);
  check(r, { 'menu 200': (x) => x.status === 200 });
  sleep(5 + Math.random() * 20); // building happens in the browser, no requests
}

export function order() {
  const key = uuidv4();
  const body = JSON.stringify({
    restaurant_slug: __ENV.RESTAURANT, branch_id: __ENV.BRANCH, menu_version_id: __ENV.MENU_VERSION,
    idempotency_key: key, locale: 'ar', fulfilment: 'pickup', customer: { name: 'k6' },
    items: [{ builder: 'burger', preset: 'classic', qty: 1 }],
  });
  const params = { headers: { 'content-type': 'application/json' } };
  const r = http.post(`${BASE}/api/orders`, body, params);
  check(r, { 'order 200': (x) => x.status === 200 });
  // same key again must return the same order, not a new one
  const r2 = http.post(`${BASE}/api/orders`, body, params);
  check(r2, { 'idempotent': (x) => x.status === 200 && x.json('order_id') === r.json('order_id') });
}
