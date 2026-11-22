import {
  exportSnapshotAsSqliteDump,
  getD1Config,
  getD1TableCounts,
  syncCategoryToD1,
  syncConversationToD1,
  syncListingToD1,
  syncReportToD1,
  syncSettingsToD1,
  syncSnapshotToD1,
  syncUserToD1,
  syncWantedToD1,
} from '../server/d1Storage';

function parseJsonBody(body: any): Record<string, any> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') return body;
  return {};
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Accept, Authorization, x-user-id, x-user-email, x-user-role'
  );
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const cfg = getD1Config();
  const query = req.query || {};

  if (req.method === 'GET') {
    const counts = cfg.configured ? await getD1TableCounts().catch(() => null) : null;
    res.status(200).json({
      success: true,
      configured: cfg.configured,
      databaseId: cfg.databaseId,
      tables: counts,
    });
    return;
  }

  if (req.method === 'POST') {
    const body = parseJsonBody(req.body);
    const action = String(query.action || body.action || 'sync').toLowerCase();

    if (action === 'export-sql') {
      const sql = exportSnapshotAsSqliteDump(body.snapshot || body || {});
      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.status(200).send(sql);
      return;
    }

    if (action === 'push-item') {
      const type = String(body.type || '').toLowerCase();
      const data = body.data;
      if (!data) {
        res.status(400).json({ success: false, error: 'data is required' });
        return;
      }
      let ok = false;
      if (type === 'listing') ok = await syncListingToD1(data);
      else if (type === 'category') ok = await syncCategoryToD1(data);
      else if (type === 'settings') ok = await syncSettingsToD1(data);
      else if (type === 'user') ok = await syncUserToD1(data);
      else if (type === 'wanted_request') ok = await syncWantedToD1(data);
      else if (type === 'report') ok = await syncReportToD1(data);
      else if (type === 'conversation') ok = await syncConversationToD1(data);

      res.status(200).json({ success: true, synced: ok, configured: cfg.configured });
      return;
    }

    const result = await syncSnapshotToD1(body.snapshot || body || {});
    res.status(result.success || !result.configured ? 200 : 502).json(result);
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
