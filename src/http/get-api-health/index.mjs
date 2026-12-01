// GET /api/health
// Placeholder for the future API (Lambda + RDS Postgres + Redis).
export async function handler () {
  return {
    statusCode: 200,
    headers: {
      'content-type': 'application/json; charset=utf8',
      'cache-control': 'no-cache, no-store, must-revalidate',
    },
    body: JSON.stringify({ status: 'ok' }),
  }
}
