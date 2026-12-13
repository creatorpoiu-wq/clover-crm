import { NextRequest } from 'next/server';
import {
  authenticateWidgetRequest,
  getWidgetServiceClient,
  type WidgetAuthResult,
} from '@/lib/widget-auth';

export async function authenticateStudioApiKey(
  req: NextRequest | Request
): Promise<WidgetAuthResult | null> {
  const apiKeyHeader = req.headers.get('x-clover-api-key');
  if (apiKeyHeader && !req.headers.get('x-clover-widget-key')) {
    const clonedHeaders = new Headers(req.headers);
    clonedHeaders.set('x-clover-widget-key', apiKeyHeader);
    const wrapped = new Request(req.url, { headers: clonedHeaders });
    return authenticateWidgetRequest(wrapped);
  }
  return authenticateWidgetRequest(req);
}

export { getWidgetServiceClient };
