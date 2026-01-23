const GET = async ({ url, cookies }) => {
  return new Response(JSON.stringify({ message: "Not implemented" }), {
    status: 501,
    headers: { "Content-Type": "application/json" }
  });
};
export {
  GET
};
