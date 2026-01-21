const GET = async ({ locals }) => {
  return new Response(JSON.stringify({ message: "Not implemented" }), {
    status: 501,
    headers: { "Content-Type": "application/json" }
  });
};
export {
  GET
};
