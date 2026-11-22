import { Hono } from 'hono';
import { api, type Bindings } from './api';
const app = new Hono<{
    Bindings: Bindings;
}>();
app.route('/api', api);
app.notFound(c => c.json({ error: 'Not found' }, 404));
export default app;
