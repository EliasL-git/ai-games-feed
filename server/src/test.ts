import "dotenv/config";
import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.get("/", (_, res) => res.json({ status: "ok", port: process.env.PORT }));

const port = process.env.PORT || "3001";
app.listen(Number(port), () => {
  console.log(`[test] server running on :${port}`);
});
