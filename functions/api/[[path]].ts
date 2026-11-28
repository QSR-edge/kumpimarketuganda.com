import { buildWorkerCorsHeaders, handleApiRequest, type Env } from '../../cloudflare/worker';

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  const apiRes = await handleApiRequest(context.request, context.env);
  if (apiRes) return apiRes;

  return new Response(JSON.stringify({ success: false, error: 'API endpoint not found' }), {
    status: 404,
    headers: {
      ...buildWorkerCorsHeaders(context.request, 'GET, POST, DELETE, OPTIONS', context.env),
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
};
