export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).send("Method Not Allowed");
  }

  try {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    }
    const rawBody = Buffer.concat(chunks);

    const supabaseRes = await fetch(
      "https://supabase.co",
      {
        method: "POST",
        headers: {
          "Content-Type": req.headers["content-type"] || "application/json",
          "x-paystack-signature": req.headers["x-paystack-signature"] || "",
        },
        body: rawBody,
      }
    );

    const text = await supabaseRes.text();
    return res.status(supabaseRes.status).send(text);
  } catch (err) {
    return res.status(500).send(err.message);
  }
}
